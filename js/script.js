'use strict';

const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const mast = one('.mast');
const menu = one('#menu');
const nav = one('#navigation');
const steps = all('.step');
const slides = all('.slide');
const previewControls = all('.view-switch button');
const process = one('.process');
const backdrop = one('.shape-plane');
const amounts = all('[data-count]');
const formatter = new Intl.NumberFormat('en-IN');
let activeStep = 0;
let scrollFrame = 0;
let countFrame = 0;
let revealed = new Set();

function animate(node, frames, options) {
  if (!motion.matches) return node.animate(frames, options);
}
function setMenu(open) {
  mast.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  if (open) animate(nav, [{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}], {duration:200,easing:'ease-out'});
}
menu.addEventListener('click', () => setMenu(!mast.classList.contains('open')));
nav.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mast.classList.contains('open')) {setMenu(false);menu.focus();}
});
matchMedia('(max-width:800px)').addEventListener('change', () => setMenu(false));

function moveToStep(index) {
  if (index === activeStep) return;
  slides.forEach((slide, i) => {
    const old = i === activeStep;
    const current = i === index;
    slide.classList.toggle('active', current);
    slide.setAttribute('aria-hidden', String(!current));
    if (old || current) {
      slide.getAnimations().forEach(a => a.cancel());
      animate(slide, [{opacity:old ? 1 : 0},{opacity:current ? 1 : 0}], {duration:300,easing:'ease-out'});
    }
  });
  previewControls.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
  activeStep = index;
}
previewControls.forEach((button, index) => {
  button.addEventListener('click', () => {
    const rect = steps[index].getBoundingClientRect();
    const target = innerHeight * (innerWidth <= 600 ? .72 : .5);
    window.scrollTo({top:window.scrollY + rect.top + rect.height / 2 - target,behavior:'instant'});
    moveToStep(index);
  });
});

const monthControls = all('.axis button');
const monthlyValues = monthControls.map(button => Number(button.dataset.amount));
const lowBill = Math.min(...monthlyValues);
const billRange = Math.max(...monthlyValues) - lowBill;
const billPoints = monthlyValues.map((amount,index) => [
  12 + index * 416 / (monthlyValues.length - 1),
  118 - (amount - lowBill) / billRange * 88
]);
const billPath = billPoints.map(([x,y],i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
one('.trend').setAttribute('d',billPath);
one('#chart-fill').setAttribute('d',billPath + ' V146 H12 Z');
function inspectMonth(index) {
  const [x,y] = billPoints[index];
  one('#bill-amount').textContent = '₹' + formatter.format(monthlyValues[index]);
  one('#bill-month').textContent = monthControls[index].dataset.month;
  const guide = one('#chart-guide'), point = one('#chart-point');
  guide.setAttribute('x1',x);guide.setAttribute('x2',x);guide.setAttribute('y1',y);
  point.setAttribute('cx',x);point.setAttribute('cy',y);
  monthControls.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
}
monthControls.forEach((button,index) => {
  button.addEventListener('click',() => inspectMonth(index));
  button.addEventListener('keydown',event => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const next = (index + direction + monthControls.length) % monthControls.length;
    monthControls[next].focus();
    inspectMonth(next);
  });
});

function updateScroll() {
  scrollFrame = 0;
  const y = Math.max(0, window.scrollY);
  const height = window.innerHeight;
  const range = document.documentElement.scrollHeight - height;
  one('.progress').style.transform = 'scaleX(' + (range > 0 ? Math.min(1,y/range) : 0) + ')';
  mast.classList.toggle('scrolled', y > 40);
  backdrop.style.transform = motion.matches ? 'none' : 'translateY(' + Math.min(y,one('.hero').offsetHeight)*.15 + 'px)';
  const target = height * (innerWidth <= 600 ? .72 : .5);
  let nearest = 0, distance = Infinity;
  steps.forEach((step,i) => {
    const rect = step.getBoundingClientRect();
    const delta = Math.abs(rect.top + rect.height/2 - target);
    if (delta < distance) {distance=delta;nearest=i;}
  });
  moveToStep(nearest);
  const rect = process.getBoundingClientRect();
  const fraction = Math.max(0,Math.min(1,(height*.85-rect.top)/(rect.height+height*.15)));
  process.style.setProperty('--fill',(motion.matches ? 100 : fraction*100)+'%');
}
function requestScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}
window.addEventListener('scroll',requestScroll,{passive:true});
window.addEventListener('resize',requestScroll);
updateScroll();

function heroMotion() {
  animate(one('.blob'),[{transform:'translate(-3%,2%)'},{transform:'translate(4%,-3%)'}],{duration:9000,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  animate(one('.float'),[{translate:'0 3px'},{translate:'0 -5px'}],{duration:3600,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  animate(one('.trend'),[{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],{duration:1500,easing:'ease-out'});
}
heroMotion();
function printCounters(fraction) {
  amounts.forEach(node => {
    const n = Math.round(Number(node.dataset.count)*fraction);
    node.textContent = ('money' in node.dataset ? '₹' : '') + formatter.format(n);
  });
}
function countUp() {
  if (motion.matches) return;
  const start = performance.now();
  function frame(now) {
    const t = Math.max(0,Math.min(1,(now-start)/1000));
    printCounters(1-Math.pow(1-t,3));
    if (t<1) countFrame=requestAnimationFrame(frame);
  }
  countFrame=requestAnimationFrame(frame);
}
const observer = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting || revealed.has(target)) continue;
    revealed.add(target);observer.unobserve(target);
    const nodes = target.hasAttribute('data-group') ? Array.from(target.children) : [target];
    nodes.forEach((node,i) => {
      const x = Number(node.dataset.side || 0)*24;
      animate(node,[{opacity:0,transform:'translate('+x+'px,24px)'},{opacity:1,transform:'none'}],
        {duration:600,delay:i*80,easing:'ease-out',fill:'backwards'});
    });
    if (target.classList.contains('stats')) countUp();
  }
},{threshold:.12});
all('[data-group],.step,.beta-inner').forEach(node=>observer.observe(node));
motion.addEventListener('change',()=>{
  if (motion.matches) {
    document.getAnimations().forEach(animation=>animation.cancel());
    cancelAnimationFrame(countFrame);printCounters(1);
  } else heroMotion();
  requestScroll();
});

let toastTimer;
one('#beta form').addEventListener('submit',event=>{
  event.preventDefault();
  one('#toast').textContent='Thanks for your interest. This form is a local preview.';
  event.currentTarget.reset();
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{one('#toast').textContent='';},6000);
});
