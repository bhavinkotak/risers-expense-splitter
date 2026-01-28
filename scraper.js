/**
 * Cricket Match Scorecard Parser for Risers (Team 88)
 * 1. Get all match IDs from https://www.dallascricket.org/team/88/schedules
 * 2. For each match, visit https://www.dallascricket.org/match/{matchId}/score/scoreresult
 * 3. Extract players who batted and did not bat
 */

const puppeteer = require('puppeteer');
const fs = require('fs');

const CONFIG = {
  TEAM_ID: 88,
  TEAM_NAME: 'Risers',
  SCHEDULES_URL: 'https://www.dallascricket.org/team/88/schedules',
  SCORECARD_URL_TEMPLATE: 'https://www.dallascricket.org/match/{matchId}/score/scoreresult',
  OUTPUT_FILE: 'match_data.json'
};

async function getAllMatchIds(page) {
  console.log('📅 Loading schedules page...');
  
  await page.goto(CONFIG.SCHEDULES_URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 5000));
  
  // Scroll down to load all fixture items
  console.log('  Scrolling to load all matches...');
  let previousHeight = 0;
  let scrollAttempts = 0;
  
  do {
    previousHeight = await page.evaluate(() => document.body.scrollHeight);
    
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await new Promise(r => setTimeout(r, 2000));
    
    const currentHeight = await page.evaluate(() => document.body.scrollHeight);
    scrollAttempts++;
    
    if (currentHeight === previousHeight) break;
    if (scrollAttempts > 50) break;
    
  } while (scrollAttempts < 50);
  
  // Extract match IDs from page text (Match ID - XXXX pattern)
  const matchIds = await page.evaluate(() => {
    const pageText = document.body.innerText;
    const matches = pageText.match(/Match ID[:\s-]*(\d+)/gi) || [];
    
    const ids = new Set();
    matches.forEach(m => {
      const id = m.match(/(\d+)/)?.[1];
      if (id) ids.add(id);
    });
    
    // Also check for links (backup)
    document.querySelectorAll('a[href*="/match/"]').forEach(link => {
      const match = link.href.match(/\/match\/(\d+)/);
      if (match) ids.add(match[1]);
    });
    
    return Array.from(ids).sort((a, b) => parseInt(b) - parseInt(a)); // Sort by ID descending (newest first)
  });
  
  console.log(`✅ Found ${matchIds.length} unique matches\n`);
  return matchIds;
}

async function getMatchInfo(page, matchId) {
  // First go to the main match page to get date and opponent
  const matchUrl = `https://www.dallascricket.org/match/${matchId}`;
  
  try {
    await page.goto(matchUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));
    
    const info = await page.evaluate(() => {
      const text = document.body.innerText;
      
      // Extract date
      const dateMatch = text.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}/i);
      
      // Check if rained out
      const isRainedOut = text.toLowerCase().includes('stopped due to rain') || 
                          (text.includes('0 ov 0/0') && !text.match(/\d+\/\d+\s*\(\d+.*ov\)/i));
      
      return {
        date: dateMatch ? dateMatch[0] : null,
        isRainedOut
      };
    });
    
    return info;
  } catch (e) {
    return { date: null, isRainedOut: false };
  }
}

async function parseScorecard(page, matchId) {
  const scorecardUrl = CONFIG.SCORECARD_URL_TEMPLATE.replace('{matchId}', matchId);
  
  try {
    await page.goto(scorecardUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2000));
    
    // Click on Scorecard tab if exists
    await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a'));
      const scorecard = links.find(l => l.href && l.href.includes('scoreresult'));
      if (scorecard) scorecard.click();
    });
    await new Promise(r => setTimeout(r, 1500));
    
    // Click on Risers tab (could be team one or team two)
    await page.evaluate(() => {
      const tabs = document.querySelectorAll('[class*="team"], [class*="divider"], [class*="switch"]');
      tabs.forEach(tab => {
        if (tab.textContent.toLowerCase().includes('risers')) {
          tab.click();
        }
      });
    });
    await new Promise(r => setTimeout(r, 1500));
    
    // Extract all data from scorecard page
    const data = await page.evaluate(() => {
      const result = {
        batters: [],
        didNotBat: [],
        isValidMatch: false,
        isRainedOut: false,
        date: null
      };
      
      const pageText = document.body.innerText;
      
      // Extract date from page
      const dateMatch = pageText.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}/i);
      if (dateMatch) result.date = dateMatch[0];
      
      // Check if this match was rained out (no actual innings happened)
      // A match is rained out if:
      // 1. Contains "stopped due to Rain" AND
      // 2. Does NOT have actual scores like "136/2 (17.3 OV)"
      const hasRainText = pageText.toLowerCase().includes('stopped due to rain');
      const hasActualScores = !!pageText.match(/\d+\/\d+\s*\(\d+(\.\d+)?\s*(ov|OV)\)/);
      
      if (hasRainText && !hasActualScores) {
        result.isRainedOut = true;
        return result;
      }
      
      // Check if there's actual batting data (Batter table with players)
      if (!pageText.includes('Batter') && !pageText.includes('Batsman')) {
        return result;
      }
      
      result.isValidMatch = true;
      
      // Find batting tables
      const tables = document.querySelectorAll('table');
      
      tables.forEach(table => {
        const tableText = table.innerText || '';
        
        // Check for batting table (has Batter header and score columns)
        if (tableText.includes('Batter') && (tableText.includes('Runs') || tableText.includes('Balls') || tableText.includes('R'))) {
          const rows = table.querySelectorAll('tbody tr, tr');
          
          rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length >= 2) {
              let name = cells[0]?.innerText?.trim();
              
              if (name && name.length > 2 && name.length < 50) {
                // Clean name - remove captain/wicketkeeper markers
                name = name.replace(/\([c†wk]+\)/gi, '').trim();
                name = name.replace(/\s+/g, ' ').trim();
                
                // Filter out headers and totals
                const lowerName = name.toLowerCase();
                if (!lowerName.includes('batter') && 
                    !lowerName.includes('batsman') &&
                    !lowerName.includes('extras') && 
                    !lowerName.includes('total') &&
                    !name.match(/^\d+$/)) {
                  result.batters.push(name);
                }
              }
            }
          });
        }
        
        // Check for "Did not bat" section
        if (tableText.includes('Did not bat')) {
          const spans = table.querySelectorAll('span strong, strong, span');
          
          spans.forEach(span => {
            let name = span.innerText?.trim();
            
            if (name && name.length > 2 && name.length < 50 && 
                !name.includes('Did not bat')) {
              name = name.replace(/\([c†wk]+\)/gi, '').trim();
              name = name.replace(/\s+/g, ' ').trim();
              
              if (name.length > 2) {
                result.didNotBat.push(name);
              }
            }
          });
        }
      });
      
      // Remove duplicates
      result.batters = [...new Set(result.batters)];
      result.didNotBat = [...new Set(result.didNotBat)];
      
      return result;
    });
    
    return data;
    
  } catch (error) {
    console.error(`    Error parsing scorecard: ${error.message}`);
    return { batters: [], didNotBat: [], isValidMatch: false, isRainedOut: false, date: null };
  }
}

async function runScraper() {
  let browser;
  
  try {
    console.log('🚀 Starting Risers Cricket Match Parser\n');
    console.log(`Team: ${CONFIG.TEAM_NAME} (ID: ${CONFIG.TEAM_ID})`);
    console.log(`Schedules URL: ${CONFIG.SCHEDULES_URL}\n`);
    
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    // Get all match IDs
    const matchIds = await getAllMatchIds(page);
    
    if (matchIds.length === 0) {
      console.error('❌ No matches found. Exiting.');
      return;
    }
    
    // Process each match
    const matchData = [];
    const playerParticipation = new Map(); // Track all players and their matches
    
    for (let i = 0; i < matchIds.length; i++) {
      const matchId = matchIds[i];
      console.log(`\n🔍 Processing match ${i + 1}/${matchIds.length}: ID ${matchId}`);
      
      // Parse scorecard directly (handles date extraction and rained-out detection)
      const scoreData = await parseScorecard(page, matchId);
      
      if (scoreData.isRainedOut) {
        console.log(`   ⏭️  Skipped - Rained out / No play`);
        matchData.push({
          matchId,
          date: scoreData.date,
          status: 'rained_out',
          batters: [],
          didNotBat: [],
          allPlayers: []
        });
        continue;
      }
      
      if (!scoreData.isValidMatch) {
        console.log(`   ⏭️  Skipped - No valid batting data`);
        matchData.push({
          matchId,
          date: scoreData.date,
          status: 'no_data',
          batters: [],
          didNotBat: [],
          allPlayers: []
        });
        continue;
      }
      
      const allPlayers = [...new Set([...scoreData.batters, ...scoreData.didNotBat])];
      
      console.log(`   ✅ Date: ${scoreData.date || 'Unknown'}`);
      console.log(`   ✅ Batted: ${scoreData.batters.length} players`);
      console.log(`   ✅ Did not bat: ${scoreData.didNotBat.length} players`);
      
      // Track player participation
      allPlayers.forEach(player => {
        if (!playerParticipation.has(player)) {
          playerParticipation.set(player, []);
        }
        playerParticipation.get(player).push({
          matchId,
          date: scoreData.date,
          batted: scoreData.batters.includes(player)
        });
      });
      
      matchData.push({
        matchId,
        date: scoreData.date,
        status: 'played',
        batters: scoreData.batters,
        didNotBat: scoreData.didNotBat,
        allPlayers
      });
    }
    
    // Create participation grid
    const playedMatches = matchData.filter(m => m.status === 'played');
    const allPlayers = Array.from(playerParticipation.keys()).sort();
    
    const participationGrid = {};
    allPlayers.forEach(player => {
      participationGrid[player] = {};
      playedMatches.forEach(match => {
        const participated = match.allPlayers.includes(player);
        const batted = match.batters.includes(player);
        
        participationGrid[player][match.matchId] = {
          date: match.date,
          participated: participated ? 'X' : '',
          batted: batted ? 'Batted' : (participated ? 'DNB' : '')
        };
      });
    });
    
    // Save results
    const output = {
      team: CONFIG.TEAM_NAME,
      teamId: CONFIG.TEAM_ID,
      scrapedAt: new Date().toISOString(),
      summary: {
        totalMatches: matchData.length,
        playedMatches: playedMatches.length,
        rainedOutMatches: matchData.filter(m => m.status === 'rained_out').length,
        uniquePlayers: allPlayers.length
      },
      players: allPlayers,
      matches: matchData,
      participationGrid
    };
    
    fs.writeFileSync(CONFIG.OUTPUT_FILE, JSON.stringify(output, null, 2));
    
    console.log('\n\n📊 === SUMMARY ===');
    console.log(`Total matches found: ${output.summary.totalMatches}`);
    console.log(`Matches played: ${output.summary.playedMatches}`);
    console.log(`Matches rained out: ${output.summary.rainedOutMatches}`);
    console.log(`Unique players: ${output.summary.uniquePlayers}`);
    console.log(`\n✅ Data saved to ${CONFIG.OUTPUT_FILE}`);
    
    // Print player participation summary
    if (allPlayers.length > 0) {
      console.log('\n📋 Player Participation:');
      allPlayers.forEach(player => {
        const matches = playerParticipation.get(player);
        const battedCount = matches.filter(m => m.batted).length;
        console.log(`  ${player}: ${matches.length} matches (batted in ${battedCount})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
  } finally {
    if (browser) await browser.close();
  }
}

runScraper();
