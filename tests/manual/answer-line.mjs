/**
 * One readable line for an API answer, for request-by-request walkthroughs (MANUAL_TESTING M37).
 * Reads the body from stdin followed by the HTTP status that `curl -w ' %{http_code}'` appends (an
 * empty body, as with 204, is fine). Arguments: who, method, path, and optionally the request body,
 * printed as given (callers shorten ids first).
 *
 *   curl -s -w ' %{http_code}' ... | node tests/manual/answer-line.mjs MEMBER PATCH /lists/<party> '{"name":"x"}'
 *
 * The answer is summarised by its shape: an error, a list of lists or households, a list, an item, an
 * import, a comparison or plan (its stores), a household.
 */
import fs from 'node:fs';

const [who = '', method = '', path = '', sent = ''] = process.argv.slice(2);
const text = fs.readFileSync(0, 'utf8').trim();
const match = /(^|\s)(\d{3})$/.exec(text);
const status = match ? match[2] : '???';
const raw = match ? text.slice(0, match.index).trim() : text;

function summary(body) {
  if (body === null || typeof body !== 'object') return JSON.stringify(body);
  if (body.error !== undefined) return `error: ${body.error}`;
  if (Array.isArray(body)) return `[${body.map((x) => x.name).join(', ')}]`;
  if (Array.isArray(body.members)) return `household "${body.name}": ${body.members.map((m) => `${m.displayName || m.email} (${m.role})`).join(', ')}`;
  if (Array.isArray(body.items) && body.ownerId) return `list "${body.name}", ${body.items.length} items, ${body.householdId ? 'shared' : 'private'}`;
  if (Array.isArray(body.items) && body.matched !== undefined) return `imported ${body.items.map((i) => `${i.name} x${i.quantity}`).join(', ')}`;
  if (body.result && Array.isArray(body.stores)) return `${body.options ? 'plan' : 'comparison'} over ${body.stores.length} store(s)`;
  if (body.listId && body.name) return `item "${body.name}" x${body.quantity}${body.completed ? ', done' : ''}`;
  return JSON.stringify(body).slice(0, 80);
}

let answer = '(no body)';
if (raw !== '') {
  try {
    answer = summary(JSON.parse(raw));
  } catch {
    answer = raw.slice(0, 80);
  }
}
const request = `${who.padEnd(6)} ${method.padEnd(6)} ${path}${sent ? ` ${sent}` : ''}`;
console.log(`${request.padEnd(78)} -> ${status}  ${answer}`);
