// Local, scripted test lab only. No live account activity.
export const MAX_MESSAGES=48;
export const creatorHandle = name => typeof name==='string' && name.toLowerCase().replace(/^@/,'')==='creatorofgantum';
export const agents=Object.freeze([{name:'Piper',role:'Onboarding test',initial:'P'},{name:'Atlas',role:'Community test',initial:'A'},{name:'Mira',role:'Safety test',initial:'M'}]);
const scenarios=Object.freeze({
 welcome:["I’m testing whether a new member can tell where to edit their profile.","Discover and Circle need distinct wording so members know who can see a post.","The privacy settings should be easy to find before someone shares anything publicly."],
 discover:["I’m checking whether the video and following tabs are easy to find.","A profile should show follower counts without pretending test accounts are real followers.","Test posts should stay in this private lab, not appear in a real person’s feed."],
 credits:["The Credits page says recognition points have no cash value. That is clear.","I can see my private recognition history and recognize consenting mutual contacts.","No purchases, cash-out, point trading or balance transfers are available."],
 safety:["I’m testing how clearly the website marks simulated activity.","A member should be able to find report and block controls easily.","A simulation should never send unsolicited messages, reveal private data or inflate public metrics."]
});
export const scenarioKeys=Object.keys(scenarios);
export function sampleRound(topic){const lines=scenarios[topic];if(!lines)throw Error('Choose a test scenario.');return agents.map((agent,i)=>({speaker:agent.name,kind:'simulation',text:lines[i],time:Date.now()}))}
export function addLabMessages(previous,next){return [...previous,...next].slice(-MAX_MESSAGES)}
