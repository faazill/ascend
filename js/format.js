'use strict';
const numbers = new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
const number = n => Number.isFinite(n) ? numbers.format(n) : 'Unavailable';
function inr(n){return Number.isFinite(n)?(n<0?'-':'')+'₹'+number(Math.abs(n)):'Unavailable';}
function lakh(n){const a=Math.abs(n);return a>=1e7?inr(n/1e7)+' crore':a>=1e5?inr(n/1e5)+' lakh':inr(n);}
const percent=n=>Number.isFinite(n)?new Intl.NumberFormat('en-IN',{maximumFractionDigits:1}).format(n)+'%':'Unavailable';
const companyLabel=s=>String(s||'').replace(/\s*\(made-up demo company\)/gi,'').trim();
