import { loadWorkflowTemplate } from './workflow-schema';
import { applyAskFirstBlocks, askFirstEnabled, renderContextFor, type RenderContext } from './workflow-rules';

/**
 * A PM-loop workflow's SKILL.md (or a persona's subagent body): its template with the
 * portfolio ask-first blocks resolved for this workspace's mode and rules (BET-080).
 */
export function renderSkillBody(id: string, projectRoot?: string, ctx?: RenderContext): string {
  const context = ctx ?? renderContextFor(projectRoot);
  return applyAskFirstBlocks(loadWorkflowTemplate(id), askFirstEnabled(id, context));
}
