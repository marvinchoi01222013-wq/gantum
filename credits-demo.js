// A local-only fictional credit demonstration. No blockchain, external transfers,
// payments, account-to-account balance changes, or Firebase writes.
export const CAP = 122_000_000; // integer hundredths of a demo credit
export const START = 1;
export const MILESTONE = 100_000;
export const PREVIEW_REWARD = 10;
export const MAX_EVENTS = 40;
export const MAX_MESSAGES = 48;
export const RECIPIENT = 'Practice wallet (fictional)';
export const newWallet = () => ({version:1, available:START, practice:0, reserve:CAP-START, rewarded:false, history:[{kind:'starter',units:START,time:Date.now()}]});
const eventTypes = ['starter','practice-send','practice-return','milestone-preview'];
export function isWallet(s){
 return !!s && s.version===1 && [s.available,s.practice,s.reserve].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=CAP) && s.available+s.practice+s.reserve===CAP && typeof s.rewarded==='boolean' && s.reserve===CAP-START-(s.rewarded?PREVIEW_REWARD:0) && Array.isArray(s.history)&&s.history.length<=MAX_EVENTS&&s.history.every(e=>e&&eventTypes.includes(e.kind)&&Number.isSafeInteger(e.units)&&e.units>0&&e.units<=CAP&&Number.isSafeInteger(e.time)&&e.time>=0&&e.time<=8.64e15);
}
export function fromStorage(raw){try{const s=JSON.parse(raw);return isWallet(s)?s:newWallet()}catch{return newWallet()}}
export const formatCredits = units => (units/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function parseAmount(raw){const value=String(raw).trim();if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(value))return null;const [whole,frac='']=value.split('.');const units=Number(whole)*100+Number(frac.padEnd(2,'0'));return Number.isSafeInteger(units)&&units>0&&units<=CAP?units:null;}
function record(s,kind,units){return {...s,history:[{kind,units,time:Date.now()},...s.history].slice(0,MAX_EVENTS)}}
export function move(s,units,direction){
 if(!isWallet(s)||!Number.isSafeInteger(units)||units<=0||!['send','return'].includes(direction))throw Error('Enter a valid positive amount.');
 const sending=direction==='send';const from=sending?s.available:s.practice;if(units>from)throw Error('Not enough demo credits in that wallet.');
 const delta=sending?-units:units;return record({...s,available:s.available+delta,practice:s.practice-delta},sending?'practice-send':'practice-return',units);
}
export function previewMilestone(s){if(!isWallet(s))throw Error('Invalid demo wallet.');if(s.rewarded)throw Error('You already previewed this milestone.');return record({...s,available:s.available+PREVIEW_REWARD,reserve:s.reserve-PREVIEW_REWARD,rewarded:true},'milestone-preview',PREVIEW_REWARD)}
export const creatorHandle = name => typeof name==='string' && name.toLowerCase().replace(/^@/,'')==='creatorofgantum';
export const agents=Object.freeze([{name:'Piper',role:'Onboarding test',initial:'P'},{name:'Atlas',role:'Community test',initial:'A'},{name:'Mira',role:'Safety test',initial:'M'}]);
const scenarios=Object.freeze({
 welcome:["I’m testing whether a new member can tell where to edit their profile.","Discover and Circle need distinct wording so members know who can see a post.","The privacy settings should be easy to find before someone shares anything publicly."],
 discover:["I’m checking whether the video and following tabs are easy to find.","A profile should show follower counts without pretending test accounts are real followers.","Test posts should stay in this private lab, not appear in a real person’s feed."],
 credits:["My demo wallet says the credits have no cash value. That is clear.","I can move demo credits between fictional practice wallets and inspect the history.","No payment, investment, withdrawal or real-member transfer is available in this demo."],
 safety:["I’m testing how clearly the website marks simulated activity.","A member should be able to find report and block controls easily.","A simulation should never send unsolicited messages, reveal private data or inflate public metrics."]
});
export const scenarioKeys=Object.keys(scenarios);
export function sampleRound(topic){const lines=scenarios[topic];if(!lines)throw Error('Choose a test scenario.');return agents.map((agent,i)=>({speaker:agent.name,kind:'simulation',text:lines[i],time:Date.now()}))}
export function addLabMessages(previous,next){return [...previous,...next].slice(-MAX_MESSAGES)}
