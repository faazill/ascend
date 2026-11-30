// Workspace defaults and fixed figures used by the public pages and analyst.
const WORKSPACE_DEFAULTS = {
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
  starter:0, team:24999, starterWorkspaces:1, teamHistory:12,
  onboardingStep:2, onboardingSteps:3, minimumPassword:10
};

const PRICE_CSV = `id,layer,category,item,vendor,unit,price_inr,out_inr,quality,confidence
M01,Models,LLM API,GPT-6.2 Astra,OpenAI,1M tokens,740,3700,97,verified
M02,Models,LLM API,GPT-6.2 Sol,OpenAI,1M tokens,185,925,90,verified
M03,Models,LLM API,GPT-6.1 Terra,OpenAI,1M tokens,92.5,462,82,verified
M04,Models,LLM API,GPT-6 Luna,OpenAI,1M tokens,9.25,46.25,66,verified
M05,Models,LLM API,Claude Fable 5.2,Anthropic,1M tokens,740,3700,97,verified
M06,Models,LLM API,Claude Opus 5.5,Anthropic,1M tokens,370,1850,94,verified
M07,Models,LLM API,Claude Sonnet 5.5,Anthropic,1M tokens,185,925,90,verified
M08,Models,LLM API,Claude Haiku 5.5,Anthropic,1M tokens,9.25,46.25,66,verified
M09,Models,LLM API,Gemini 3.5 Flash,Google,1M tokens,139,832,85,verified
M10,Models,Self-hosted model,Open-weight 70B on own GPU,Self-hosted,GPU hours,0,0,78,estimate
T01,Tooling,Vector database,Pinecone Standard,Pinecone,month,4625,,,verified
T02,Tooling,Vector database,Pinecone Builder,Pinecone,month,1850,,,verified
T03,Tooling,Observability,Langfuse Core,Langfuse,month,2682,,,verified
T04,Tooling,Observability,Langfuse Pro,Langfuse,month,18408,,,verified
T05,Tooling,Observability,Datadog Agent Observability,Datadog,month,14800,,,verified
T06,Tooling,Hosting,Vercel Pro,Vercel,seat month,1850,,,verified
T07,Tooling,Reranker,Cohere Rerank 5,Cohere,1k searches,,,,check price
I01,Infra,Compute,App server 4 vCPU,AWS,month,12950,,,estimate
I02,Infra,Compute,Managed Postgres small,AWS,month,8788,,,estimate
I03,Infra,GPU,8x H100 node,AWS,hour,5088,,,estimate
I04,Infra,GPU,1x H100 80GB,Cloud GPU,hour,324,,,estimate
I05,Infra,GPU,1x A100 80GB,Cloud GPU,hour,204,,,estimate
I06,Infra,GPU,1x L4 24GB,Cloud GPU,hour,74,,,estimate
I07,Infra,Network,Load balancer and egress,AWS,month,5550,,,estimate
I08,Infra,Inference server,vLLM on GPU,Open source,month,0,,,assumption
D01,Data and storage,Object storage,S3 Standard,AWS,GB month,2.13,,,estimate
D02,Data and storage,Vector storage,Pinecone storage,Pinecone,GB month,30.53,,,verified
D03,Data and storage,Vector writes,Pinecone writes,Pinecone,1M units,370,,,verified
D04,Data and storage,Vector reads,Pinecone reads,Pinecone,1M units,1480,,,verified
P01,People and other,Engineering,ML engineer India loaded,Internal,month,231250,,,assumption
P02,People and other,Support,Support agent India loaded,Internal,month,55500,,,assumption
P03,People and other,Software seats,Copilot-style seat,Vendor,user month,2775,,,estimate`;
