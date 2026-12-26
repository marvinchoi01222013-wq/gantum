// Derive a first-use display state; skipping is not completion.
export const firstStep=({contacts,picks,dismissed})=>picks>0?'done':dismissed?'skipped':contacts>0?'pick':'contact';
export const betaComplete=({setupUnaided,pickUnaided})=>setupUnaided===true&&pickUnaided===true;
