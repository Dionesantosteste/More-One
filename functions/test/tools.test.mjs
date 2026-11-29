import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COMPUTE_TOOLS, runCompute, toTurn, TURN_TOOLS } from '../lib/tools.js';

const ctx = { today: '2026-11-29', partnerName: 'Ana' };

test('todas as ferramentas são strict e exigem todos os campos', () => {
  for (const t of [...COMPUTE_TOOLS, ...TURN_TOOLS]) {
    assert.equal(t.strict, true, t.name);
    assert.deepEqual([...t.input_schema.required].sort(), Object.keys(t.input_schema.properties).sort(), t.name);
    assert.equal(t.input_schema.additionalProperties, false, t.name);
  }
});

test('calcular_leitura bate com o app (355 dias em 2027)', () => {
  const r = JSON.parse(runCompute('calcular_leitura', { escopo: 'biblia', inicio: '2027-01-01', fim: '2027-12-31', dias: 'todos', pausar_feriados: true }));
  assert.equal(r.dias_de_leitura, 355);
  assert.deepEqual(r.distribuicao, { 3: 231, 4: 124 });
});

test('calcular_frequencia: 150 em 2027 = 3x/semana', () => {
  const r = JSON.parse(runCompute('calcular_frequencia', { meta: 150, inicio: '2027-01-01', fim: '2027-12-31', semanas_folga: 0 }));
  assert.equal(r.perWeek, 3);
  assert.equal(r.slack, 6);
});

test('propor_meta_leitura gera rascunho com plano diário', () => {
  const t = toTurn('propor_meta_leitura', { escopo: 'evangelhos', inicio: '2026-11-29', fim: '2027-01-07', dias: 'todos', pausar_feriados: false, lembrete: '06:30' }, ctx, 'Montei assim.');
  assert.equal(t.draft.type, 'goal');
  assert.equal(t.draft.goal.target, 89);
  assert.equal(Object.values(t.draft.goal.reading.perDay).reduce((a, b) => a + b, 0), 89);
});

test('propor_tarefa é aplicada direto', () => {
  const t = toTurn('propor_tarefa', { titulo: 'Dentista', data: '2026-11-30', hora: '15:00' }, ctx, '');
  assert.equal(t.autoApply, true);
  assert.equal(t.draft.task.time, '15:00');
});

test('perguntar devolve opções', () => {
  const t = toTurn('perguntar', { pergunta: 'Em quais dias?', opcoes: ['Todo dia', 'Seg a sex'] }, ctx, 'Boa!');
  assert.deepEqual(t.options, ['Todo dia', 'Seg a sex']);
  assert.match(t.reply, /Em quais dias/);
});

test('período inválido vira erro (a IA corrige)', () => {
  assert.throws(() => toTurn('propor_meta_valor', { titulo: 'x', valor: 100, inicio: '2027-01-10', fim: '2027-01-01', ritmo: 'semanal', compartilhada: false, lembrete: null }, ctx, ''));
});
