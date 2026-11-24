// Seeds a realistic demo project for Context Pack for Jira.
// Run in the browser console of your Atlassian site (same origin, signed in as a site admin).
// Creates: Confluence space CHK with a spec + runbook, Jira project CHK with an epic,
// stories with acceptance criteria, comments, links and resolved "history" issues.
(async () => {
  const H = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Atlassian-Token': 'no-check' };
  const call = async (method, url, body) => {
    const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${t.slice(0, 400)}`);
    return t ? JSON.parse(t) : null;
  };
  const log = [];
  const me = await call('GET', '/rest/api/3/myself');
  const base = location.origin;

  // ---------- Confluence ----------
  let space;
  try { space = await call('GET', '/wiki/rest/api/space/CHK'); }
  catch { space = await call('POST', '/wiki/rest/api/space', { key: 'CHK', name: 'Checkout Team' }); }
  const spaceV2 = (await call('GET', '/wiki/api/v2/spaces?keys=CHK')).results[0];
  const page = async (title, value) => {
    const found = await call('GET', `/wiki/api/v2/spaces/${spaceV2.id}/pages?title=${encodeURIComponent(title)}`);
    if (found.results.length) return found.results[0];
    return call('POST', '/wiki/api/v2/pages', { spaceId: spaceV2.id, status: 'current', title, body: { representation: 'storage', value } });
  };
  const spec = await page('Spec: Automatic retry for failed card payments', `
<h2>Problem</h2><p>About 4% of card payments fail with transient gateway errors (HTTP 502/504, <code>processing_error</code>). Customers see "Payment failed" and 38% of them abandon the order.</p>
<h2>Decision</h2><p>Retry transient failures automatically on the server, up to 3 attempts with exponential backoff (1s, 2s, 4s) plus jitter. Never retry hard declines (<code>card_declined</code>, <code>insufficient_funds</code>, <code>fraudulent</code>).</p>
<h2>Idempotency</h2><p>Every attempt must reuse the same <code>Idempotency-Key</code> header, derived from <code>order_id</code>, so a customer is never charged twice. See ADR-012.</p>
<h2>Observability</h2><ul><li>Emit metric <code>payments.retry.count</code> tagged by gateway error code.</li><li>Log each attempt with order_id and attempt number. Never log card numbers.</li></ul>
<h2>Out of scope</h2><ul><li>Retrying 3-D Secure challenges.</li><li>Switching to a backup gateway (tracked separately).</li></ul>`);
  const runbook = await page('Runbook: Payment gateway incidents', `
<h2>Symptoms</h2><p>Spike in <code>payments.failed</code> with error <code>gateway_timeout</code>.</p>
<h2>Steps</h2><ol><li>Check the gateway status page.</li><li>If retries exceed 20% of traffic for 10 minutes, set feature flag <code>payments.retry.enabled</code> to false.</li><li>Post in #checkout-incidents.</li></ol>`);
  const pageUrl = (p) => `${base}/wiki/spaces/CHK/pages/${p.id}`;
  log.push(`Confluence: ${pageUrl(spec)} , ${pageUrl(runbook)}`);

  // ---------- Jira project ----------
  let project;
  try { project = await call('GET', '/rest/api/3/project/CHK'); }
  catch {
    await call('POST', '/rest/api/3/project', {
      key: 'CHK', name: 'Checkout Web', projectTypeKey: 'software',
      projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-agility-scrum', leadAccountId: me.accountId,
    });
    project = await call('GET', '/rest/api/3/project/CHK');
  }
  const types = Object.fromEntries((project.issueTypes || []).map((t) => [t.name, t.id]));

  const t = (text, marks) => ({ type: 'text', text, ...(marks ? { marks } : {}) });
  const p = (...c) => ({ type: 'paragraph', content: c });
  const h = (text) => ({ type: 'heading', attrs: { level: 3 }, content: [t(text)] });
  const ul = (...items) => ({ type: 'bulletList', content: items.map((i) => ({ type: 'listItem', content: [p(t(i))] })) });
  const doc = (...c) => ({ type: 'doc', version: 1, content: c });
  const card = (url) => p({ type: 'inlineCard', attrs: { url } });

  const existing = await call('POST', '/rest/api/3/search/jql', { jql: 'project = CHK', fields: ['summary'], maxResults: 100 });
  const bySummary = Object.fromEntries(existing.issues.map((i) => [i.fields.summary, i.key]));
  const create = async (type, summary, description, extra = {}) => {
    if (bySummary[summary]) return bySummary[summary];
    const r = await call('POST', '/rest/api/3/issue', {
      fields: { project: { key: 'CHK' }, issuetype: { id: types[type] }, summary, description, ...extra },
    });
    bySummary[summary] = r.key;
    return r.key;
  };
  const comment = (key, text) => call('POST', `/rest/api/3/issue/${key}/comment`, { body: doc(p(t(text))) });
  const done = async (key) => {
    const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
    const d = transitions.find((x) => x.to.statusCategory?.key === 'done');
    if (d) await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: d.id } });
  };
  const link = (type, inward, outward) => call('POST', '/rest/api/3/issueLink', { type: { name: type }, inwardIssue: { key: inward }, outwardIssue: { key: outward } }).catch(() => {});

  // History: resolved issues the agent should learn from.
  const h1 = await create('Bug', 'Customers charged twice when payment retry times out',
    doc(p(t('A client-side retry after a gateway timeout created a second charge. Root cause: the retry generated a new Idempotency-Key.')),
      p(t('Fix: derive the Idempotency-Key from order_id and reuse it on every attempt. Documented in ADR-012.'))));
  const h2 = await create('Task', 'Add retry with backoff to webhook delivery',
    doc(p(t('Webhook delivery now retries 5 times with exponential backoff and jitter using the shared retryWithBackoff() helper in src/lib/retry.ts.'))));
  const h3 = await create('Bug', 'Payment gateway timeout errors not surfaced in metrics',
    doc(p(t('Gateway 504s were counted as generic failures. Added the gateway error code as a metric tag.'))));
  if (!existing.issues.length) { for (const k of [h1, h2, h3]) await done(k); }

  const epic = await create('Epic', 'Payment reliability Q4',
    doc(p(t('Reduce failed checkouts caused by transient payment errors from 4% to under 1% this quarter.')),
      p(t('Guardrails: no double charges, no card data in logs, every change behind a feature flag.'))));

  const story = await create('Story', 'Retry failed card payments automatically',
    doc(
      p(t('As a shopper, I want my card payment to be retried automatically when the gateway has a temporary problem, so that I do not have to re-enter my card or abandon my order.')),
      p(t('Spec: ')), card(pageUrl(spec)),
      p(t('Incident runbook: ')), card(pageUrl(runbook)),
      h('Acceptance criteria'),
      ul('Transient gateway errors (502, 504, processing_error) are retried up to 3 times with exponential backoff',
        'Hard declines (card_declined, insufficient_funds, fraudulent) are never retried',
        'Every attempt reuses the same Idempotency-Key so the customer is charged at most once',
        'Metric payments.retry.count is emitted, tagged by gateway error code',
        'Retries can be switched off with the feature flag payments.retry.enabled'),
      h('Notes'),
      p(t('Reuse the existing retry helper if possible.'))),
    { parent: { key: epic } });
  const blocked = await create('Story', 'Show "We are retrying your payment" message at checkout',
    doc(p(t('Show a friendly progress message while the server retries a payment.')),
      h('Acceptance criteria'), ul('Message appears after the first failed attempt', 'Message is accessible to screen readers')),
    { parent: { key: epic } });
  const bug = await create('Bug', 'Checkout button stays disabled after a failed payment',
    doc(p(t('After any failed payment the Pay button stays disabled until the page is reloaded.')),
      p(t('Given a payment fails')), p(t('When the error message is shown')), p(t('Then the Pay button is enabled again'))),
    { parent: { key: epic } });

  if (!existing.issues.length) {
    await link('Blocks', story, blocked);
    await link('Relates', story, h1);
    await comment(story, 'PM: priority for this sprint. Finance asked us to be extra careful about double charges after the incident in the summer.');
    await comment(story, 'Tech lead: please put this behind the payments.retry.enabled flag, default off, and add the dashboard panel before rollout.');
  }
  log.push(`Jira: ${base}/browse/${story} (main demo story), epic ${epic}, blocked ${blocked}, bug ${bug}, history ${h1} ${h2} ${h3}`);
  return log;
})();
