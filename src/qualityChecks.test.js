import test from 'node:test';
import assert from 'node:assert/strict';
import { runProofread, runMstpV4Check } from './qualityChecks.js';

test('proofreading detects repeated words with paragraph location', () => {
  const findings = runProofread('Intro\nThe the applicant saves the form.');
  const repeated = findings.find(f => f.ruleId === 'PROOF-001');
  assert.ok(repeated);
  assert.equal(repeated.paragraph, 2);
  assert.equal(repeated.excerpt.toLowerCase(), 'the the');
});

test('proofreading detects punctuation spacing', () => {
  const findings = runProofread('Enter the name , then save.');
  assert.ok(findings.some(f => f.ruleId === 'PROOF-002'));
});

test('MSTPv4 checks flag vague instructions', () => {
  const findings = runMstpV4Check('Click here to continue.');
  assert.ok(findings.some(f => f.ruleId === 'MSTP-001'));
});

test('MSTPv4 checks flag procedure-step punctuation', () => {
  const findings = runMstpV4Check('1. Select Save');
  assert.ok(findings.some(f => f.ruleId === 'MSTP-004'));
});

test('MSTPv4 checks identify skipped heading levels', () => {
  const findings = runMstpV4Check('Chapter\nSubsection\nDetail', [
    { title: 'Chapter', level: 1 },
    { title: 'Subsection', level: 3 }
  ]);
  assert.ok(findings.some(f => f.ruleId === 'MSTP-010'));
});

test('empty input is reported instead of returning a false pass', () => {
  assert.ok(runProofread('').some(f => f.ruleId === 'PROOF-000'));
  assert.ok(runMstpV4Check('').some(f => f.ruleId === 'MSTP-000'));
});

test('proofreading detects singular and plural subject-verb agreement errors', () => {
  const findings = runProofread('This are an example.\nThey is ready.');
  assert.ok(findings.some(f => f.ruleId === 'PROOF-011' && f.paragraph === 1));
  assert.ok(findings.some(f => f.ruleId === 'PROOF-012' && f.paragraph === 2));
});

test('proofreading detects incorrect auxiliary verb forms', () => {
  const findings = runProofread('The user does not clicks Save.\nThe applicant could of submitted the form.');
  assert.ok(findings.some(f => f.ruleId === 'PROOF-014'));
  assert.ok(findings.some(f => f.ruleId === 'PROOF-017'));
});

test('proofreading detects incorrect articles and third-person verb form', () => {
  const findings = runProofread('The system show an update.\nThe user selects a apple.');
  assert.ok(findings.some(f => f.ruleId === 'PROOF-018'));
  assert.ok(findings.some(f => f.ruleId === 'PROOF-015'));
});
