import { defineCatalog } from '@json-render/core'
import { defineRegistry } from '@json-render/react'
import { schema } from '@json-render/react/schema'
import { agentDefinitions } from './catalog/agent.js'
import { agentRegistryComponents } from './react/agent-registry.js'

export type * from './catalog/agent-props.js'
export * from './components/agent/index.js'
export { agentRegistryComponents, connectPromptInput, useBoundOrLocal } from './react/agent-registry.js'

export const agentCatalog = defineCatalog(schema, { components: agentDefinitions, actions: {} })
export const { registry: agentRegistry } = defineRegistry(agentCatalog, { components: agentRegistryComponents })
