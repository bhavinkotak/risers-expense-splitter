/**
 * Risers Cricket Match Parser - API Version
 * Uses the Dallas Cricket Organization API directly
 */

const https = require('https');
const fs = require('fs');

const CONFIG = {
  TEAM_ID: 88,
  TEAM_NAME: 'Risers',
  API_BASE: 'https://dallascricket.org:3000/api',
  OUTPUT_FILE: 'match_data.json',
  // Filter: Start from DCL Summer Tournament 2025 (April 2025)
  START_DATE: '2025-04-01',
  START_TOURNAMENT: 'DCL Summer Tournament 2025'
};

// Name aliases - map variations to canonical names
const NAME_ALIASES = {
  'Bhavin Narendra Kotak': 'Bhavin Kotak',
  'N Sreekanta Prasad': 'Nanjangud Sreekanta Prasad',
  // Add more aliases as needed
};

// Normalize player names (remove extra spaces, trim, apply aliases)
function normalizeName(name) {
  let normalized = name.replace(/\s+/g, ' ').trim();
  // Apply alias if exists
  if (NAME_ALIASES[normalized]) {
    normalized = NAME_ALIASES[normalized];
  }
  return normalized;
}

// Make API request
function fetchAPI(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse JSON from ${url}`));
        }
      });
    }).on('error', reject);
  });
}

// Fetch all schedules with pagination - API uses offsets 0-5 to get all data
async function getAllSchedules() {
  const allMatches = new Map();
  
  console.log('📅 Fetching all matches from API...');
  
  // API returns different sets for offsets 0-5
  for (let offset = 0; offset <= 10; offset++) {
    const url = `${CONFIG.API_BASE}/schedules/${CONFIG.TEAM_ID}?offset=${offset}&teamId=${CONFIG.TEAM_ID}`;
    const response = await fetchAPI(url);
    const matches = response.teamShedules || [];
    
    if (matches.length === 0) continue;
    
    matches.forEach(m => {
      if (!allMatches.has(m.id)) {
        allMatches.set(m.id, m);
      }
    });
    
    console.log(`   Offset ${offset}: ${matches.length} matches (unique total: ${allMatches.size})`);
  }
  
  return Array.from(allMatches.values());
}

// Parse player names from score_details
function parseMatchData(match) {
  const result = {
    matchId: match.id,
    date: match.date,
    team1Name: match.team1Name,
    team2Name: match.team2Name,
    tournamentName: match.tournament_name,
    venue: match.ground_name,
    isMatchEnded: match.is_match_ended === 1,
    status: 'unknown',
    batters: [],
    didNotBat: [],
    allPlayers: []
  };
  
  // Check if match was rained out / no play
  if (!match.score_details) {
    result.status = 'no_data';
    return result;
  }
  
  let scoreDetails;
  try {
    scoreDetails = typeof match.score_details === 'string' 
      ? JSON.parse(match.score_details) 
      : match.score_details;
  } catch (e) {
    result.status = 'parse_error';
    return result;
  }
  
  // Check if match has actual play data
  if (!scoreDetails.inning1 && !scoreDetails.inning2) {
    result.status = 'rained_out';
    return result;
  }
  
  // Check for no result, rained out, or force stopped
  if (scoreDetails.extraDetails?.isNoResult) {
    result.status = 'rained_out';
    return result;
  }
  
  if (scoreDetails.extraDetails?.isForceStop) {
    result.status = 'rained_out';
    return result;
  }
  
  // Check if rain message exists and no actual overs were bowled
  if (scoreDetails.extraDetails?.message?.toLowerCase().includes('rain') ||
      scoreDetails.extraDetails?.message?.toLowerCase().includes('weather')) {
    const totalOvers = (scoreDetails.inning1?.overs || 0) + (scoreDetails.inning2?.overs || 0);
    if (totalOvers === 0) {
      result.status = 'rained_out';
      return result;
    }
  }
  
  // Determine which inning Risers batted and bowled
  let risersInning = null;
  let risersInningKey = null;
  let opponentInning = null;
  let opponentInningKey = null;
  
  if (scoreDetails.inning1?.teamId === CONFIG.TEAM_ID) {
    risersInning = scoreDetails.inning1;
    risersInningKey = 'inning1';
    opponentInning = scoreDetails.inning2;
    opponentInningKey = 'inning2';
  } else if (scoreDetails.inning2?.teamId === CONFIG.TEAM_ID) {
    risersInning = scoreDetails.inning2;
    risersInningKey = 'inning2';
    opponentInning = scoreDetails.inning1;
    opponentInningKey = 'inning1';
  } else if (scoreDetails.inning1?.teamName?.toLowerCase().includes('risers')) {
    risersInning = scoreDetails.inning1;
    risersInningKey = 'inning1';
    opponentInning = scoreDetails.inning2;
    opponentInningKey = 'inning2';
  } else if (scoreDetails.inning2?.teamName?.toLowerCase().includes('risers')) {
    risersInning = scoreDetails.inning2;
    risersInningKey = 'inning2';
    opponentInning = scoreDetails.inning1;
    opponentInningKey = 'inning1';
  }
  
  if (!risersInning) {
    result.status = 'team_not_found';
    return result;
  }
  
  result.status = 'played';
  
  // Extract batters from Risers' batting innings
  if (risersInning.batters && Array.isArray(risersInning.batters)) {
    result.batters = risersInning.batters.map(b => normalizeName(b.name));
  }
  
  // Extract Did Not Bat from extraDetails
  const dnbKey = risersInningKey === 'inning1' ? 'inning1DidNotBat' : 'inning2DidNotBat';
  if (scoreDetails.extraDetails?.[dnbKey] && Array.isArray(scoreDetails.extraDetails[dnbKey])) {
    // These are player IDs, need to look them up
    result.didNotBatIds = scoreDetails.extraDetails[dnbKey];
  }
  
  // Extract Risers bowlers from opponent's batting innings (Risers bowl when opponent bats)
  if (opponentInning?.bowlers && Array.isArray(opponentInning.bowlers)) {
    const bowlerNames = opponentInning.bowlers.map(b => normalizeName(b.name));
    // Bowlers who aren't in batters list are "did not bat"
    bowlerNames.forEach(name => {
      if (!result.batters.includes(name) && !result.didNotBat.includes(name)) {
        result.didNotBat.push(name);
      }
    });
  }
  
  // All players = batters + did not bat
  result.allPlayers = [...new Set([...result.batters, ...result.didNotBat])];
  
  return result;
}

async function runScraper() {
  try {
    console.log('🚀 Starting Risers Cricket Match Parser (API Version)\n');
    console.log(`Team: ${CONFIG.TEAM_NAME} (ID: ${CONFIG.TEAM_ID})`);
    console.log(`API Base: ${CONFIG.API_BASE}`);
    console.log(`Filter: Matches from ${CONFIG.START_DATE} onwards (${CONFIG.START_TOURNAMENT})\n`);
    
    // Fetch all matches
    const allMatches = await getAllSchedules();
    console.log(`\n✅ Found ${allMatches.length} total matches`);
    
    // Filter by date (from DCL Summer 2025 onwards)
    const startDate = new Date(CONFIG.START_DATE);
    const filteredMatches = allMatches
      .filter(m => new Date(m.date) >= startDate)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    
    console.log(`📋 Filtered to ${filteredMatches.length} matches from ${CONFIG.START_DATE} onwards\n`);
    
    // Process each match
    const matchData = [];
    const playerParticipation = new Map();
    
    for (const match of filteredMatches) {
      const isRisersTeam1 = match.team1_id === CONFIG.TEAM_ID;
      const opponent = isRisersTeam1 ? match.team2Name : match.team1Name;
      console.log(`🔍 Processing match ${match.id}: vs ${opponent} (${match.date}) - ${match.tournament_name}`);
      
      const data = parseMatchData(match);
      
      if (data.status === 'played') {
        console.log(`   ✅ Batters: ${data.batters.length}, DNB: ${data.didNotBat.length}`);
        
        // Track player participation
        data.allPlayers.forEach(player => {
          if (!playerParticipation.has(player)) {
            playerParticipation.set(player, []);
          }
          playerParticipation.get(player).push({
            matchId: data.matchId,
            date: data.date,
            batted: data.batters.includes(player)
          });
        });
      } else {
        console.log(`   ⏭️  ${data.status}`);
      }
      
      matchData.push(data);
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
        noDataMatches: matchData.filter(m => m.status === 'no_data').length,
        uniquePlayers: allPlayers.length
      },
      players: allPlayers,
      matches: matchData,
      participationGrid
    };
    
    fs.writeFileSync(CONFIG.OUTPUT_FILE, JSON.stringify(output, null, 2));
    console.log(`\n📊 Results saved to ${CONFIG.OUTPUT_FILE}`);
    
    // Print summary
    console.log('\n📈 Summary:');
    console.log(`   Total Matches: ${output.summary.totalMatches}`);
    console.log(`   Played Matches: ${output.summary.playedMatches}`);
    console.log(`   Rained Out/No Data: ${output.summary.rainedOutMatches + output.summary.noDataMatches}`);
    console.log(`   Unique Players: ${output.summary.uniquePlayers}`);
    
    // Print player list
    console.log('\n👥 Players Found:');
    allPlayers.forEach(player => {
      const matches = playerParticipation.get(player);
      const battedCount = matches.filter(m => m.batted).length;
      console.log(`   ${player}: ${matches.length} matches (batted: ${battedCount})`);
    });
    
    return output;
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  }
}

// Run the scraper
runScraper().catch(console.error);
