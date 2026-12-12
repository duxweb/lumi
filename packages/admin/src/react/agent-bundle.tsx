import { connectPromptInput } from '@duxweb/lumi-ui/agent'
import { AdminPromptMentionPicker, AgentMentionPickerBody } from './agent-mention.js'

export { AdminPromptMentionPicker, AgentMentionPickerBody }
export const AdminPromptInput = connectPromptInput(AdminPromptMentionPicker)
export { LumiAgentPanelInner } from './pages/LumiAgentPanelInner.js'
export { LumiAgentWorkspaceInner } from './pages/LumiAgentWorkspaceInner.js'
export { LumiAssistantPanelInner } from './pages/LumiAssistantPanelInner.js'
