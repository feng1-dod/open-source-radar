// 编辑精编的 160 个核心项目（按主题分批维护）
import { agentCuration, aiCuration } from './curation-agents-ai.mjs';
import { devCuration, frontendCuration, backendCuration } from './curation-dev-frontend-backend.mjs';
import { productivityCuration, mediaCuration, learningCuration } from './curation-productivity-media-learning.mjs';
import { securityCuration, infraCuration, mobileCuration, lifeCuration } from './curation-security-infra-mobile-life.mjs';

export const coreCuration = [
  ...agentCuration,
  ...aiCuration,
  ...devCuration,
  ...frontendCuration,
  ...backendCuration,
  ...productivityCuration,
  ...mediaCuration,
  ...learningCuration,
  ...securityCuration,
  ...infraCuration,
  ...mobileCuration,
  ...lifeCuration,
];
