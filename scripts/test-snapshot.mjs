import { seed, prepareDemo } from '../src/seed.js';
import { snapshot, hydrate, diffSnapshots, stable } from '../src/snapshot.js';

const S = prepareDemo(seed());
const first = snapshot(S);
const again = hydrate(first);
const second = snapshot(again);
const diff = diffSnapshots(first, second);
const keys = Object.keys(diff);
if (keys.length) {
  console.error('round trip changed', keys);
  for (const k of keys) {
    console.error(k, 'upserts', diff[k].upserts.length, 'deletes', diff[k].deletes.length);
    console.error('sample upsert', JSON.stringify(diff[k].upserts[0], null, 2)?.slice(0, 500));
    console.error('sample delete', JSON.stringify(diff[k].deletes[0], null, 2)?.slice(0, 500));
  }
  process.exit(1);
}

const kid = again.users.find(u => u.id === 's1');
kid.gems += 3;
const changed = snapshot(again);
const d2 = diffSnapshots(second, changed);
if (Object.keys(d2).join(',') !== 'users' || d2.users.upserts.length !== 1 || d2.users.upserts[0].id !== 's1') {
  console.error('expected one user upsert', d2);
  process.exit(1);
}
if (stable(second) === stable(changed)) {
  console.error('change was not visible');
  process.exit(1);
}
console.log('snapshot round trip ok', {
  users: first.users.length,
  sessions: first.sessions.length,
  assignments: first.assignments.length,
  lessons: first.lessons.length,
  messages: first.messages.length,
  progress: first.progress.length,
});
