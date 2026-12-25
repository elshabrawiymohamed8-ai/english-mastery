// A small offline checker for frequent mistakes. It finds known patterns only and says so; it is not a full grammar check.
import { C } from './content.js';
import { S } from './db.js';

const PAST = 'went|came|saw|made|took|sent|called|bought|said|told|gave|got|had|did|met|found|left|wrote|spoke|paid|sold|started|finished|asked|needed|wanted|worked|visited|arrived|agreed|decided|received|installed|knew|thought';
const BASE = { went: 'go', came: 'come', saw: 'see', made: 'make', took: 'take', sent: 'send', bought: 'buy', said: 'say', told: 'tell', gave: 'give', got: 'get', had: 'have', did: 'do', met: 'meet', found: 'find', left: 'leave', wrote: 'write', spoke: 'speak', paid: 'pay', sold: 'sell', knew: 'know', thought: 'think', arrived: 'arrive', agreed: 'agree', decided: 'decide', received: 'receive' };
const toBase = v => BASE[v.toLowerCase()] || v.replace(/ed$/i, '');
const RULES = [
  [new RegExp(`\\b(didn['’]?t|did not) (${PAST})\\b`, 'gi'), m => `${m[1]} ${toBase(m[2])}`, 'After "did not", use the basic verb.', 'Grammar'],
  [/\b(I|we|they|you) (am|are) agree\b/gi, m => `${m[1]} agree`, '"Agree" is a verb, so it does not need am or are.', 'Grammar'],
  [/\b(he|she|it) (don't|don’t|do not)\b/gi, m => `${m[1]} doesn't`, 'Use "doesn\'t" with he, she and it.', 'Grammar'],
  [/\b(he|she|it) (have|do|go|need|want|work|make|say|know)\b(?! to be)/gi, (m, t, i) => /\b(did|does|do|can|could|will|would|should|must|may|might|let|make|that|if)\s+$/i.test(t.slice(0, i)) ? null : `${m[1]} ${({ have: 'has', do: 'does', go: 'goes' })[m[2].toLowerCase()] || m[2] + 's'}`, 'The present verb needs -s with he, she and it.', 'Grammar'],
  [/\b(informations|equipments|advices|furnitures|feedbacks|softwares|hardwares|knowledges|homeworks)\b/gi, m => m[1].replace(/s$/, ''), 'This noun has no plural in English.', 'Vocabulary'],
  [/\ban? (information|equipment|advice|furniture|feedback|software|hardware)\b(?! \w+(er|or|s|ed)\b)/gi, m => `some ${m[1]}`, 'You can\'t count this noun, so don\'t use a or an.', 'Grammar'],
  [/\bdiscuss(ed|ing|es)? about\b/gi, m => `discuss${m[1] || ''}`, 'You discuss something, without "about".', 'Word choice'],
  [/\b(explain|suggest)(ed)? (me|you|him|her|us|them)\b/gi, m => `${m[1]}${m[2] || ''} … to ${m[3]}`, 'Say "explain it to me" or "suggest it to me".', 'Sentence structure'],
  [/\b(look|looking) forward to (hear|meet|see|receive|work|discuss)\b/gi, m => `${m[1]} forward to ${m[2]}ing`, 'After "look forward to", use the -ing form.', 'Grammar'],
  [/\b(since) (\w+ )?(days|weeks|months|years)\b(?! ago)/gi, m => `for ${m[2] || ''}${m[3]}`, 'Use "for" with a length of time and "since" with a starting point.', 'Grammar'],
  [/\b(I|we|they|he|she) (have|has) (\w+ed|sent|bought|gone|met|made|spoken) (\w+ )?(\w+ )?(yesterday|last (week|month|year)|ago)\b/gi, () => 'the past simple', 'With a finished time such as "yesterday", use the past simple.', 'Grammar'],
  [/\b(must|can|should|could|will|would|may|might) to (\w+)\b/gi, m => `${m[1]} ${m[2]}`, 'After a modal verb, leave out "to".', 'Grammar'],
  [/\bmore (better|easier|cheaper|faster|bigger|smaller|higher|lower|worse|stronger)\b/gi, m => m[1], 'This word is already a comparative.', 'Grammar'],
  [/\bdepend(s|ed)? of\b/gi, m => `depend${m[1] || ''} on`, 'The preposition is "on".', 'Word choice'],
  [/\binterested (about|for|with)\b/gi, () => 'interested in', 'The preposition is "in".', 'Word choice'],
  [/\b(if (?:\w+ ){1,2})(will|would) (\w+)\b(?=[^.?!]*,)/gi, m => /\bif (you|they) $/i.test(m[1]) && /would/i.test(m[2]) ? null : `${m[1]}${m[3]}`, 'Usually no "will" or "would" right after "if".', 'Grammar'],
  [/\b(although|even though)\b([^.?!]*), but\b/gi, m => `${m[1]}${m[2]},`, 'Use "although" or "but", not both.', 'Sentence structure'],
  [/\bi\b(?=[\s'’])/g, () => 'I', 'The word "I" is always a capital letter.', 'Spelling'],
  [/\b(recieve|recieved|adress|tommorow|tomorow|definately|seperate|occured|begining|untill|wich|becouse|buisness|bussiness|garantee|accomodate|recomend|quatation|proffesional|succesful|sucessful|calender|intrested|enviroment|goverment|maintainance|equiptment)\b/gi, m => ({ recieve: 'receive', recieved: 'received', adress: 'address', tommorow: 'tomorrow', tomorow: 'tomorrow', definately: 'definitely', seperate: 'separate', occured: 'occurred', begining: 'beginning', untill: 'until', wich: 'which', becouse: 'because', buisness: 'business', bussiness: 'business', garantee: 'guarantee', accomodate: 'accommodate', recomend: 'recommend', quatation: 'quotation', proffesional: 'professional', succesful: 'successful', sucessful: 'successful', calender: 'calendar', intrested: 'interested', enviroment: 'environment', goverment: 'government', maintainance: 'maintenance', equiptment: 'equipment' })[m[1].toLowerCase()], 'Check the spelling.', 'Spelling'],
  [/\b(\w+) \1\b/gi, m => /^(had|that|very|so|no|bye)$/i.test(m[1]) || /\d/.test(m[1]) ? null : m[1], 'The same word is written twice.', 'Spelling']
];
const LINK = ['however', 'therefore', 'although', 'because', 'so that', 'in addition', 'for example', 'as a result', 'whereas', 'despite', 'first', 'finally', 'meanwhile', 'instead', 'provided', 'unless', 'moreover', 'nevertheless', 'in order to', 'since', 'while', 'then'];
const sentenceAt = (text, i) => { const a = Math.max(text.lastIndexOf('.', i - 1), text.lastIndexOf('?', i - 1), text.lastIndexOf('!', i - 1), text.lastIndexOf('\n', i - 1)) + 1; const m = /[.?!\n]/.exec(text.slice(i)); return text.slice(a, m ? i + m.index + 1 : text.length).trim(); };

/** Possible mistakes in a text: [{wrong, right, why, cat, sentence}]. */
export function checkText(text) {
  const out = [];
  for (const [re, fix, why, cat] of RULES) for (const m of text.matchAll(re)) { const right = fix(m, text, m.index); if (right && right !== m[0]) out.push({ wrong: m[0], right, why, cat, sentence: sentenceAt(text, m.index), at: m.index }); }
  const low = text.toLowerCase().replace(/[’]/g, "'");
  const pairs = [...C.words.filter(w => S.cards.has(w.id) && w.x?.length === 2).map(w => [w.x[0], w.x[1], w.no]), ...C.grammar.flatMap(l => l.x.map(x => [x[0], x[1], l.title]))];
  for (const [bad, good, why] of pairs) {
    const b = bad.toLowerCase().replace(/[.?!]$/, ''); if (b.split(' ').length < 3 || /["(/]/.test(b)) continue;
    const i = low.indexOf(b); if (i >= 0 && !out.some(o => o.at >= i && o.at < i + b.length)) out.push({ wrong: text.slice(i, i + b.length), right: good, why, cat: 'Natural expression', sentence: sentenceAt(text, i), at: i });
  }
  return out.sort((a, b) => a.at - b.at);
}
/** Facts about a text. These are counts, not a grade. */
export function facts(text) {
  const words = text.trim().split(/\s+/).filter(Boolean), s = text.split(/[.?!]+/).filter(x => x.trim()).length, low = text.toLowerCase();
  return { words: words.length, sentences: s, avg: s ? Math.round(words.length / s) : 0, links: LINK.filter(l => new RegExp(`\\b${l}\\b`).test(low)) };
}
