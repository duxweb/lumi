import type { AgentBridge, AgentBridgeOptions } from '../core/agent/bridge.js'
import type { LumiConfig, LumiContext } from '../core/context.js'
import { createAgentBridge as createBridge } from '../core/agent/bridge.js'
import { createLumi as createContext } from '../core/context.js'
import { browserAgentControls } from './agent-controls.js'

/** Attach browser controls when a DOM is available. */
export function createAgentBridge(options: AgentBridgeOptions = {}): AgentBridge {
  return createBridge(options, browserAgentControls())
}

/** Set up the service providers and the browser agent bridge for one app. */
export function createLumi(config: LumiConfig = {}): LumiContext {
  return createContext(config, browserAgentControls())
}
