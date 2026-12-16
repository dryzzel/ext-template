import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium, expect} from '@playwright/test';
import {api, admin, base, password, future, utc, php, queryString, stamp} from './helpers.mjs';

const f = JSON.parse(fs.readFileSync('test-results/fixtures.json', 'utf8'));
const agent = [f.users.agentA.userName, password];
const manager = [f.users.manager.userName, password];
let checks = 0;
const pass = message => { checks++; console.log('PASS', message); };
// Opt these disposable users into native Import without changing any Agent Notes grants.
const role = await api('Role', {method: 'POST', data: {name: `Import QA ${stamp}`, data: {Import: true}}});
for (const key of ['agentA', 'manager']) {
    const user = await api(`User/${f.users[key].id}`);
    await api(`User/${user.id}`, {method: 'PUT', data: {rolesIds: [...user.rolesIds, role.id]}});
}

const csv = rows => rows.map(row => row.map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\n');
async function run(attributes, rows, {user = admin, ...params} = {}) {
    const response = await fetch(base + '/api/v1/Import/file', {method: 'POST',
        headers: {Authorization: 'Basic ' + Buffer.from(user.join(':')).toString('base64'), 'Content-Type': 'text/csv'},
        body: csv([attributes, ...rows]),
    });
    assert.equal(response.status, 200);
    const {attachmentId} = await response.json();
    const result = await api('Import', {method: 'POST', user, data: {
        entityType: 'DovAgentNote', attributeList: attributes, attachmentId, action: 'create', headerRow: true,
        delimiter: ',', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm:ss', timezone: 'UTC',
        defaultValues: {}, silentMode: true, idleMode: false, skipDuplicateChecking: true, ...params,
    }});
    return {...result, errors: (await api(`Import/${result.id}/errors`, {user})).list};
}
const find = async description => (await api('DovAgentNote?' + queryString({where: [{type: 'equals', attribute: 'description', value: description}]}))).list;
const label = text => `${text} ${stamp}`;
let r = await run(['description', 'customerName', 'phoneNumber', 'dateStart', 'reminderMinutes', 'assignedUserId'], [
    [label('Future'), 'Alex, Customer', '+1 555 0123', future(120), 15, f.users.agentA.id],
    [label('Overdue'), 'Overdue Customer', '', utc(new Date(Date.now() - 86400000)), 5, f.users.agentB.id],
    [label('Undated'), 'Undated Customer', '', '', -1, f.users.agentA.id],
]);
assert.equal(r.countCreated, 3); assert.equal(r.errors.length, 0);
const note = await api('DovAgentNote/' + (await find(label('Future')))[0].id);
assert.equal(note.customerName, 'Alex, Customer'); assert.equal(note.phoneNumber, '+1 555 0123');
assert.equal(note.name, label('Future')); assert.equal(note.isCallback, true);
assert.equal(note.assignedUserId, f.users.agentA.id); assert.deepEqual(note.teamsIds, [f.team.id]);
const reminders = php('reminders', note.id);
assert.equal(reminders.length, 1); assert.equal(reminders[0].userId, f.users.agentA.id); assert.equal(reminders[0].seconds, 900);
assert.equal((await api(`DovAgentNote/${note.id}`, {user: manager})).id, note.id);
await api(`DovAgentNote/${note.id}`, {user: [f.users.agentB.userName, password], status: 403});
pass('CSV imports customer data, generates summary, assigns actual agent teams, respects read ACL, and schedules the agent popup');
const overdue = (await find(label('Overdue')))[0];
assert.equal(overdue.isCallback, true); assert.equal(overdue.status, 'Open'); assert.equal(php('reminders', overdue.id).length, 0);
assert.equal((await find(label('Undated')))[0].isCallback, false);
pass('overdue callbacks remain open without expired popups; undated entries stay notes');

r = await run(['description', 'dateStart'], [[label('Self'), future()]], {user: agent});
assert.equal(r.countCreated, 1); assert.equal((await find(label('Self')))[0].assignedUserId, f.users.agentA.id);
r = await run(['description'], [[label('Default Agent')]], {defaultValues: {assignedUserId: f.users.agentB.id}});
assert.equal(r.countCreated, 1); assert.equal((await find(label('Default Agent')))[0].assignedUserId, f.users.agentB.id);
pass('agent imports default to self; administrator imports support the Agent default picker');

for (const [text, extra] of [['Missing Agent', {}], ['Invalid Agent', {assignedUserId: 'does-not-exist'}]]) {
    r = await run(['description'], [[label(text)]], {defaultValues: extra});
    assert.equal(r.countCreated, 0); assert.equal(r.errors.length, 1);
}
r = await run(['description'], [[label('Cross Agent')]], {user: agent, defaultValues: {assignedUserId: f.users.agentB.id}});
assert.equal(r.countCreated, 0); assert.equal(r.errors.length, 1);
pass('missing/invalid administrator assignment and cross-agent imports are rejected');

r = await run(['description', 'dateStart', 'reminderMinutes'], [[label('Timezone'), '2027-01-15 23:30:00', 5]],
    {timezone: 'America/Caracas', defaultValues: {assignedUserId: f.users.agentA.id}});
assert.equal(r.countCreated, 1); assert.equal((await find(label('Timezone')))[0].dateStart, '2027-01-16 03:30:00');
pass('native import timezone conversion handles the Caracas midnight boundary');

r = await run(['description', 'dateStart', 'reminderMinutes', 'isCallback'], [
    ['', future(), 0, 1], [label('Bad reminder'), future(), 7, 1],
    [label('Invalid Date'), 'not-a-date', 0, 1], [label('Conflicting Callback'), future(), 0, 0],
], {defaultValues: {assignedUserId: f.users.agentA.id}});
assert.equal(r.countCreated, 0); assert.equal(r.errors.length, 4);
pass('blank note, invalid reminder/date, and contradictory callback columns produce row errors');

r = await run(['id', 'dateStart', 'reminderMinutes'], [[note.id, future(240), 60]],
    {action: 'update', updateBy: [0], user: agent});
assert.equal(r.countUpdated, 1); assert.equal(php('reminders', note.id).length, 1); assert.equal(php('reminders', note.id)[0].seconds, 3600);
r = await run(['id', 'status'], [[note.id, 'Completed']], {action: 'update', updateBy: [0], user: agent});
assert.equal(r.countUpdated, 1); assert.equal(php('reminders', note.id).length, 0);
r = await run(['id', 'description'], [[note.id, label('Manager overwrite')]], {action: 'update', updateBy: [0], user: manager});
assert.equal(r.countUpdated, 0); assert.equal(r.errors.length, 1);
r = await run(['id', 'assignedUserId'], [[note.id, f.users.agentB.id]], {action: 'update', updateBy: [0]});
assert.equal(r.countUpdated, 0); assert.equal(r.errors.length, 1);
pass('update imports reschedule/complete with reminder cleanup while blocking manager edits and reassignment');

for (const [text, owner, expected] of [['Queued own', f.users.agentA.id, 1], ['Queued other', f.users.agentB.id, 0]]) {
    r = await run(['description', 'dateStart'], [[label(text), future()]], {user: agent, idleMode: true, defaultValues: {assignedUserId: owner}});
    php('run-import', r.id);
    const result = await api(`Import/${r.id}`);
    assert.equal(result.importedCount, expected);
    if (expected) {
        const saved = (await find(label(text)))[0];
        assert.equal(saved.createdById, f.users.agentA.id); assert.equal(php('reminders', saved.id)[0].userId, f.users.agentA.id);
    } else assert.equal((await api(`Import/${r.id}/errors`)).list.length, 1);
}
pass('background native import running as System preserves the original agent authorization and reminder recipient');

const browser = await chromium.launch({headless: true});
try {
    const page = await browser.newPage();
    await page.goto(base);
    await page.locator('#field-userName').fill(admin[0]); await page.locator('#field-password').fill(admin[1]);
    await page.locator('#btn-login').click(); await page.locator('[data-action="toggleNotepad"]').waitFor();
    await page.goto(base + '/#Import');
    await page.locator('.field[data-name="entityType"] .selectize-input').click();
    const entityOption = page.locator('.selectize-dropdown [data-value="DovAgentNote"]');
    await expect(entityOption).toHaveText('Agent Notes');
    await entityOption.click();
    await page.locator('#import-file').setInputFiles({name: 'callbacks.csv', mimeType: 'text/csv',
        buffer: Buffer.from(csv([['customerName', 'description', 'dateStart', 'assignedUserId'], ['UI Customer', label('UI import'), future(), f.users.agentA.id]]))});
    await page.locator('button[data-action="next"]').click();
    for (const [index, field] of ['customerName', 'description', 'dateStart', 'assignedUserId'].entries()) {
        await page.locator(`#column-${index}`).evaluate((element, value) => element.selectize.setValue(value), field);
    }
    await page.screenshot({path: 'test-results/import-mapping.png', fullPage: true});
    await page.locator('button[data-action="next"]').click();
    await expect.poll(async () => (await find(label('UI import'))).length).toBe(1);
    pass('Agent Notes is selectable in native Import and the browser wizard imports a CSV successfully');
} finally { await browser.close(); }
console.log(`${checks} native import workflows passed.`);
