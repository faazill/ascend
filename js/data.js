// Edit the sample workspace, prices, volumes and chart counts here.
const SAMPLE = {
  year: 2026, month: 'November', previous: 'October', history: 3,
  user: 'Priya Nair', email: 'priya@acme.com', workspace: 'Acme Support',
  budget: 800000, alert: 90, members: 4, ticketCost: 38, priorSpend: 745000,
  layers: [['Answering',530000], ['Search',170000], ['Checking',100000], ['Other',50000]],
  changes: [['Answering model',62000], ['Longer prompts',31000], ['Ticket volume',4], ['Cached replies',-18000]],
  ticketIncrease: 12000,
  plan: [
    ['Answering','Large model','Mid model',48000],
    ['Search','Mid model','Cheap model',17000],
    ['Checking','Cheap model','Cheap model',0],
    ['Repeat questions','No cache','Cache on',10000]
  ],
  tested: 400, growth: 20, annualMonths: 12,
  risk: {oneIn:12, cushion:120000, over:30, minimum:600000,
    counts:[139,312,658,1178,1733,2009,1594,1109,658,347,180,83],
    colors:['blue','blue','blue','blue','blue','blue','blue','blue','amber','amber','red','red']},
  prices:[['Mid model',2,10,'Nov 28'],['Cheap model',0.1,0.5,'Nov 28'],
    ['Large model',5,25,'Nov 28'],['Search embedding',0.02,null,'Nov 21']],
  starter:0, team:24999, starterWorkspaces:1, teamHistory:12,
  onboardingStep:2, onboardingSteps:3, minimumPassword:10
};
