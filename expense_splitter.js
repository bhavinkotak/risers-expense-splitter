/**
 * Risers Cricket Expense Splitter v2
 * 
 * Rules:
 * - Tournament expenses: Split among ALL players who played (except excluded: Viraj, Akhil)
 * - Uniform expenses: Each player owes their individual cost (paid by Bhavesh Dave)
 */

const fs = require('fs');
const matchData = require('./match_data.json');

// ============================================
// EXCLUDED PLAYERS (don't include in expense split)
// ============================================
const EXCLUDED_PLAYERS = ['Viraj Hawaldar', 'Akhil Sachdeva', 'Jagadish Damodaran', 'Karthikeyan Sekar'];

// ============================================
// UNIFORM DATA (from Uniform.csv - paid by Bhavesh Dave)
// ============================================
const uniformExpenses = [
  { player: 'Bhavesh Dave', amount: 54 },
  { player: 'Amit Suryawanshi', amount: 49 },
  { player: 'Ashish Damle', amount: 54 },
  { player: 'Bhavin Kotak', amount: 54 },
  { player: 'Sayantan Bandyopadhyay', amount: 49 },
  { player: 'Amit Kumar', amount: 54 },
  { player: 'Vinod Kurup', amount: 49 },
  { player: 'Nilesh Pawar', amount: 30 },
  { player: 'Prabir Kumar Sabat', amount: 49 },
  { player: 'Praveen Gaikwad', amount: 54 },
  { player: 'Vineet Vig', amount: 25 },
  { player: 'Rahul Patel', amount: 25 },
  { player: 'Mit Pujara', amount: 30 },
  { player: 'Pankaj Gaur', amount: 25 },
  { player: 'Rohit Gupta', amount: 30 },
  { player: 'Nanjangud Sreekanta Prasad', amount: 54 },  // Sreekanta Prasad
  { player: 'Bhavesh Vyas', amount: 25 },
  { player: 'Bhushan Chirmade', amount: 49 },
  { player: 'Vijay Seth', amount: 49 },
  { player: 'Hrishikesh Gokhale', amount: 25 },
  { player: 'Jai Kishan Rao', amount: 49 },
  { player: 'Akhil Sachdeva', amount: 25 },  // Uniform only, excluded from tournaments
  { player: 'Hitesh Behra', amount: 59 + 15 },  // Two entries: $59 + $15
];

const UNIFORM_TOTAL = uniformExpenses.reduce((sum, u) => sum + u.amount, 0);
const UNIFORM_PAID_BY = 'Bhavesh Dave';

// ============================================
// TOURNAMENT EXPENSES (from Expenses.csv)
// ============================================
const tournamentExpenses = [
  // Summer 2025 Expenses
  { description: 'Summer Registration 2025', paidBy: 'Bhavin Kotak', amount: 450, date: '2025-03-25', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Missed Umpiring', paidBy: 'Bhavin Kotak', amount: 100, date: '2025-07-15', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Missed Umpiring', paidBy: 'Bhavin Kotak', amount: 150, date: '2025-07-15', tournament: 'DCL Summer Tournament 2025' },
  { description: '9 Umpiring - Summer 2025', paidBy: 'Sayantan Bandyopadhyay', amount: 612, date: '2025-07-27', tournament: 'DCL Summer Tournament 2025' },
  
  // Fall 2025 Expenses
  { description: 'Fall Registration 2025', paidBy: 'Bhavin Kotak', amount: 450, date: '2025-07-02', tournament: 'DCL Fall Tournament 2025' },
  { description: '8 Umpiring - Fall 2025', paidBy: 'Sayantan Bandyopadhyay', amount: 544, date: '2025-10-05', tournament: 'DCL Fall Tournament 2025' },
  
  // Spring 2026 Expenses
  { description: 'Spring Registration 2026', paidBy: 'Bhavin Kotak', amount: 450, date: '2025-10-05', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Umpire Booking', paidBy: 'Bhavin Kotak', amount: 68, date: '2026-01-07', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Umpire Booking', paidBy: 'Bhavin Kotak', amount: 68, date: '2026-01-13', tournament: 'DCL Spring Tournament 2026' },
  { description: '5 Umpiring - Spring 2026', paidBy: 'Sayantan Bandyopadhyay', amount: 340, date: '2026-01-27', tournament: 'DCL Spring Tournament 2026' },
  
  // Snacks - Summer 2025
  { description: 'Banana, Water', paidBy: 'Vineet Vig', amount: 8, date: '2025-05-04', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-05-30', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-06-07', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-06-21', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-06-28', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-07-12', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Rohit Gupta', amount: 8, date: '2025-07-19', tournament: 'DCL Summer Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Bhavin Kotak', amount: 8, date: '2025-07-25', tournament: 'DCL Summer Tournament 2025' },
  
  // Snacks - Fall 2025
  { description: 'Banana, Water', paidBy: 'Bhavesh Dave', amount: 8, date: '2025-08-03', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Rohit Gupta', amount: 8, date: '2025-08-09', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Pankaj Gaur', amount: 8, date: '2025-08-16', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Amit Kumar', amount: 8, date: '2025-08-23', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Vineet Vig', amount: 8, date: '2025-09-13', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Prabir Kumar Sabat', amount: 8, date: '2025-09-20', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Amit Suryawanshi', amount: 8, date: '2025-09-27', tournament: 'DCL Fall Tournament 2025' },
  { description: 'Banana, Water', paidBy: 'Nilesh Pawar', amount: 8, date: '2025-10-05', tournament: 'DCL Fall Tournament 2025' },
  
  // Snacks - Spring 2026
  { description: 'Banana, Water', paidBy: 'Hitesh Behra', amount: 8, date: '2025-11-01', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Banana, Water', paidBy: 'Hrishikesh Gokhale', amount: 8, date: '2025-11-09', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Banana, Water', paidBy: 'Vijay Seth', amount: 8, date: '2025-11-15', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Banana, Water', paidBy: 'Mit Pujara', amount: 8, date: '2025-11-22', tournament: 'DCL Spring Tournament 2026' },
  { description: 'Banana, Water', paidBy: 'Vinod Kurup', amount: 8, date: '2025-12-13', tournament: 'DCL Spring Tournament 2026' },
];

// ============================================
// MANUAL PLAYER ADDITIONS (for matches not yet in API or with missing data)
// ============================================
const MANUAL_PLAYER_ADDITIONS = {
  'DCL Spring Tournament 2026': [
    'Sayantan Bandyopadhyay',  // Match 4042 vs Tekleaders (Jan 27, 2026)
    'Pankaj Gaur',             // Regular player, unavailable for Spring games
    'Praveen Gaikwad'          // Regular player, unavailable for Spring games
  ]
};

// ============================================
// GET PLAYERS BY TOURNAMENT (all who played, excluding Viraj/Akhil)
// ============================================
function getPlayersByTournament() {
  const byTournament = {};
  
  matchData.matches.forEach(m => {
    if (m.status !== 'played') return;
    const t = m.tournamentName;
    if (!byTournament[t]) byTournament[t] = new Set();
    
    m.allPlayers.forEach(p => {
      if (!EXCLUDED_PLAYERS.includes(p)) {
        byTournament[t].add(p);
      }
    });
  });
  
  // Add manual player additions
  Object.entries(MANUAL_PLAYER_ADDITIONS).forEach(([tournament, players]) => {
    if (!byTournament[tournament]) byTournament[tournament] = new Set();
    players.forEach(p => {
      if (!EXCLUDED_PLAYERS.includes(p)) {
        byTournament[tournament].add(p);
      }
    });
  });
  
  // Convert to arrays
  const result = {};
  Object.entries(byTournament).forEach(([t, players]) => {
    result[t] = Array.from(players).sort();
  });
  
  return result;
}

// ============================================
// CALCULATE EXPENSE SPLITS
// ============================================
function calculateExpenseSplits() {
  const playersByTournament = getPlayersByTournament();
  
  const results = {
    byTournament: {},
    uniformExpenses: {
      paidBy: UNIFORM_PAID_BY,
      totalAmount: UNIFORM_TOTAL,
      details: uniformExpenses
    },
    playerSummary: {},
    totalExpenses: 0
  };
  
  // Initialize player summary for ALL players (from uniforms + tournaments)
  const allPlayers = new Set();
  uniformExpenses.forEach(u => allPlayers.add(u.player));
  Object.values(playersByTournament).forEach(players => {
    players.forEach(p => allPlayers.add(p));
  });
  
  allPlayers.forEach(player => {
    results.playerSummary[player] = {
      totalOwes: 0,
      totalPaid: 0,
      uniformOwes: 0,
      tournamentOwes: 0,
      byTournament: {}
    };
  });
  
  // Process tournament expenses
  tournamentExpenses.forEach(exp => {
    const t = exp.tournament;
    if (!results.byTournament[t]) {
      results.byTournament[t] = {
        expenses: [],
        totalAmount: 0,
        eligiblePlayers: playersByTournament[t] || [],
        perPlayerShare: 0
      };
    }
    results.byTournament[t].expenses.push(exp);
    results.byTournament[t].totalAmount += exp.amount;
    results.totalExpenses += exp.amount;
  });
  
  // Calculate per-player share for each tournament
  Object.entries(results.byTournament).forEach(([tournament, data]) => {
    const playerCount = data.eligiblePlayers.length;
    data.perPlayerShare = playerCount > 0 ? data.totalAmount / playerCount : 0;
    
    // Track what each player owes
    data.eligiblePlayers.forEach(player => {
      if (!results.playerSummary[player]) {
        results.playerSummary[player] = {
          totalOwes: 0,
          totalPaid: 0,
          uniformOwes: 0,
          tournamentOwes: 0,
          byTournament: {}
        };
      }
      results.playerSummary[player].tournamentOwes += data.perPlayerShare;
      results.playerSummary[player].totalOwes += data.perPlayerShare;
      results.playerSummary[player].byTournament[tournament] = {
        owes: data.perPlayerShare,
        paid: 0
      };
    });
    
    // Track what each person paid
    data.expenses.forEach(exp => {
      const payer = exp.paidBy;
      if (!results.playerSummary[payer]) {
        results.playerSummary[payer] = {
          totalOwes: 0,
          totalPaid: 0,
          uniformOwes: 0,
          tournamentOwes: 0,
          byTournament: {}
        };
      }
      results.playerSummary[payer].totalPaid += exp.amount;
      if (!results.playerSummary[payer].byTournament[tournament]) {
        results.playerSummary[payer].byTournament[tournament] = { owes: 0, paid: 0 };
      }
      results.playerSummary[payer].byTournament[tournament].paid += exp.amount;
    });
  });
  
  // Add uniform expenses
  results.totalExpenses += UNIFORM_TOTAL;
  
  // Track uniform payments (Bhavesh Dave paid)
  if (!results.playerSummary[UNIFORM_PAID_BY]) {
    results.playerSummary[UNIFORM_PAID_BY] = {
      totalOwes: 0,
      totalPaid: 0,
      uniformOwes: 0,
      tournamentOwes: 0,
      byTournament: {}
    };
  }
  results.playerSummary[UNIFORM_PAID_BY].totalPaid += UNIFORM_TOTAL;
  
  // Track what each player owes for uniform
  uniformExpenses.forEach(u => {
    if (!results.playerSummary[u.player]) {
      results.playerSummary[u.player] = {
        totalOwes: 0,
        totalPaid: 0,
        uniformOwes: 0,
        tournamentOwes: 0,
        byTournament: {}
      };
    }
    results.playerSummary[u.player].uniformOwes = u.amount;
    results.playerSummary[u.player].totalOwes += u.amount;
  });
  
  // Calculate net balance
  Object.entries(results.playerSummary).forEach(([player, data]) => {
    data.netBalance = data.totalPaid - data.totalOwes;
  });
  
  return results;
}

// ============================================
// PRINT RESULTS
// ============================================
function printResults() {
  const results = calculateExpenseSplits();
  
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║              RISERS CRICKET - EXPENSE SPLIT CALCULATOR v2                ║');
  console.log('║    (All players who played included, except: Viraj, Akhil)               ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝\n');
  
  // Tournament breakdown
  Object.entries(results.byTournament).forEach(([tournament, data]) => {
    console.log(`\n📅 ${tournament}`);
    console.log('─'.repeat(70));
    console.log(`Total Expenses: $${data.totalAmount.toFixed(2)}`);
    console.log(`Players: ${data.eligiblePlayers.length}`);
    console.log(`Per Player Share: $${data.perPlayerShare.toFixed(2)}`);
  });
  
  // Uniform breakdown
  console.log(`\n👕 UNIFORMS (Paid by ${UNIFORM_PAID_BY})`);
  console.log('─'.repeat(70));
  console.log(`Total: $${UNIFORM_TOTAL}`);
  console.log('Individual costs:');
  uniformExpenses.forEach(u => {
    console.log(`  ${u.player}: $${u.amount}`);
  });
  
  // Player Summary
  console.log('\n\n╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                          PLAYER SUMMARY                                   ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝\n');
  
  const sortedPlayers = Object.entries(results.playerSummary)
    .sort((a, b) => b[1].netBalance - a[1].netBalance);
  
  console.log('Player                          | Paid      | Uniform   | Tournament| Total Owes| Balance');
  console.log('─'.repeat(95));
  
  sortedPlayers.forEach(([player, data]) => {
    const balance = data.netBalance >= 0 
      ? `+$${data.netBalance.toFixed(2)}` 
      : `-$${Math.abs(data.netBalance).toFixed(2)}`;
    const balanceIcon = data.netBalance >= 0 ? '🟢' : '🔴';
    console.log(
      `${player.padEnd(30)} | $${data.totalPaid.toFixed(2).padStart(7)} | $${data.uniformOwes.toFixed(2).padStart(7)} | $${data.tournamentOwes.toFixed(2).padStart(8)} | $${data.totalOwes.toFixed(2).padStart(8)} | ${balanceIcon} ${balance}`
    );
  });
  
  // Settlement
  console.log('\n\n╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                        SETTLEMENT SUMMARY                                 ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝\n');
  
  const creditors = sortedPlayers.filter(([_, d]) => d.netBalance > 0.01);
  const debtors = sortedPlayers.filter(([_, d]) => d.netBalance < -0.01);
  
  console.log('Players who are OWED money:');
  creditors.forEach(([player, data]) => {
    console.log(`  🟢 ${player}: +$${data.netBalance.toFixed(2)}`);
  });
  
  console.log('\nPlayers who OWE money:');
  debtors.forEach(([player, data]) => {
    console.log(`  🔴 ${player}: $${Math.abs(data.netBalance).toFixed(2)}`);
  });
  
  const totalOwed = creditors.reduce((sum, [_, d]) => sum + d.netBalance, 0);
  const totalDebt = debtors.reduce((sum, [_, d]) => sum + Math.abs(d.netBalance), 0);
  console.log(`\nTotal to collect: $${totalDebt.toFixed(2)}`);
  
  // Generate optimized payment mapping
  const paymentPlan = generateOptimizedPayments(creditors, debtors);
  
  console.log('\n\n╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                    OPTIMIZED PAYMENT PLAN                                 ║');
  console.log('║              (Minimized transactions - each person pays ONE)              ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝\n');
  
  // Group by recipient
  const byRecipient = {};
  paymentPlan.forEach(p => {
    if (!byRecipient[p.to]) byRecipient[p.to] = [];
    byRecipient[p.to].push(p);
  });
  
  Object.entries(byRecipient).forEach(([recipient, payments]) => {
    const total = payments.reduce((sum, p) => sum + p.amount, 0);
    console.log(`\n💰 PAY TO: ${recipient} (Total: $${total.toFixed(2)})`);
    console.log('─'.repeat(60));
    payments.forEach(p => {
      console.log(`   ${p.from.padEnd(30)} → $${p.amount.toFixed(2)}`);
    });
  });
  
  results.paymentPlan = paymentPlan;
  
  return results;
}

// ============================================
// GENERATE OPTIMIZED PAYMENT PLAN
// ============================================
function generateOptimizedPayments(creditors, debtors) {
  // Create working copies with remaining balances
  const creditorsData = creditors
    .map(([name, data]) => ({ name, remaining: data.netBalance }))
    .sort((a, b) => b.remaining - a.remaining);
  
  const debtorsData = debtors
    .map(([name, data]) => ({ name, owes: Math.abs(data.netBalance) }))
    .sort((a, b) => b.owes - a.owes);
  
  const payments = [];
  
  // Assign debtors to creditors, splitting if necessary
  for (const debtor of debtorsData) {
    let remainingDebt = debtor.owes;
    
    while (remainingDebt > 0.01) {
      // Find creditor with most remaining balance
      const creditor = creditorsData.find(c => c.remaining > 0.01);
      if (!creditor) break;
      
      // Pay the minimum of what debtor owes and what creditor needs
      const payAmount = Math.min(remainingDebt, creditor.remaining);
      
      if (payAmount > 0.01) {
        payments.push({
          from: debtor.name,
          to: creditor.name,
          amount: Math.round(payAmount * 100) / 100
        });
        
        creditor.remaining -= payAmount;
        remainingDebt -= payAmount;
      }
    }
  }
  
  return payments;
}

// ============================================
// GENERATE CSV
// ============================================
function generateCSV(results) {
  let csv = '';
  
  csv += 'RISERS EXPENSE SPLIT REPORT - Generated ' + new Date().toLocaleDateString() + '\n';
  csv += 'Rule: All players who played (excluding Viraj and Akhil)\n\n';
  
  // Tournament Summary
  csv += 'TOURNAMENT SUMMARY\n';
  csv += 'Tournament,Total Expenses,Players,Per Player Share\n';
  Object.entries(results.byTournament).forEach(([tournament, data]) => {
    csv += `"${tournament}",$${data.totalAmount.toFixed(2)},${data.eligiblePlayers.length},$${data.perPlayerShare.toFixed(2)}\n`;
  });
  csv += `"Uniforms (individual costs)",$${UNIFORM_TOTAL},${uniformExpenses.length},Varies\n`;
  
  // Player Summary
  csv += '\n\nPLAYER SUMMARY\n';
  csv += 'Player,Total Paid,Uniform Owes,Tournament Owes,Total Owes,Net Balance\n';
  Object.entries(results.playerSummary)
    .sort((a, b) => b[1].netBalance - a[1].netBalance)
    .forEach(([player, data]) => {
      csv += `"${player}",$${data.totalPaid.toFixed(2)},$${data.uniformOwes.toFixed(2)},$${data.tournamentOwes.toFixed(2)},$${data.totalOwes.toFixed(2)},$${data.netBalance.toFixed(2)}\n`;
    });
  
  // Uniform Details
  csv += '\n\nUNIFORM DETAILS (Paid by Bhavesh Dave)\n';
  csv += 'Player,Amount\n';
  uniformExpenses.forEach(u => {
    csv += `"${u.player}",$${u.amount}\n`;
  });
  csv += `"TOTAL",$${UNIFORM_TOTAL}\n`;
  
  // Tournament Details
  csv += '\n\nTOURNAMENT DETAILS BY PLAYER\n';
  Object.entries(results.byTournament).forEach(([tournament, data]) => {
    csv += `\n"${tournament}" - Per player: $${data.perPlayerShare.toFixed(2)}\n`;
    csv += 'Player,Owes,Paid,Balance\n';
    data.eligiblePlayers.sort().forEach(player => {
      const pd = results.playerSummary[player]?.byTournament[tournament] || { owes: 0, paid: 0 };
      csv += `"${player}",$${pd.owes.toFixed(2)},$${pd.paid.toFixed(2)},$${(pd.paid - pd.owes).toFixed(2)}\n`;
    });
  });
  
  // Payment Plan
  if (results.paymentPlan && results.paymentPlan.length > 0) {
    csv += '\n\nOPTIMIZED PAYMENT PLAN\n';
    csv += 'From,To,Amount\n';
    results.paymentPlan.forEach(p => {
      csv += `"${p.from}","${p.to}",$${p.amount.toFixed(2)}\n`;
    });
    
    // Summary by recipient
    csv += '\n\nPAYMENT SUMMARY BY RECIPIENT\n';
    const byRecipient = {};
    results.paymentPlan.forEach(p => {
      if (!byRecipient[p.to]) byRecipient[p.to] = 0;
      byRecipient[p.to] += p.amount;
    });
    csv += 'Recipient,Total to Receive\n';
    Object.entries(byRecipient).forEach(([recipient, total]) => {
      csv += `"${recipient}",$${total.toFixed(2)}\n`;
    });
  }
  
  return csv;
}

// ============================================
// MAIN
// ============================================
const results = printResults();

const csv = generateCSV(results);
fs.writeFileSync('expense_split_report.csv', csv);
console.log('\n\n💾 Report saved to expense_split_report.csv');

fs.writeFileSync('expense_split_data.json', JSON.stringify(results, null, 2));
console.log('📊 JSON saved to expense_split_data.json');
