/**
 * Capas simbólicas por desafio (objetos/cenas — sem personagens).
 * `require` estático porque o Metro precisa resolver o caminho em build time —
 * não dá para montar isso dinamicamente a partir do id.
 */

export const JOURNEY_COVER_IMAGES: Record<string, number> = {
  'gratidao-7': require('../../assets/journeys/gratidao-7.png'),
  'procrastinar-7': require('../../assets/journeys/procrastinar-7.png'),
  'com-deus-7': require('../../assets/journeys/com-deus-7.png'),
  'oracao-21': require('../../assets/journeys/oracao-21.png'),
  'biblia-365': require('../../assets/journeys/com-deus-7.png'),
  'procrastinar-21': require('../../assets/journeys/procrastinar-21.png'),
  'detox-21': require('../../assets/journeys/detox-21.png'),
  'casamento-21': require('../../assets/journeys/casamento-21.png'),
  'leitura-30': require('../../assets/journeys/leitura-30.png'),
  'economizar-30': require('../../assets/journeys/economizar-30.png'),
  'disciplina-30': require('../../assets/journeys/disciplina-30.png'),
};
