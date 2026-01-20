import { Container, Heading, Text, Button, Textarea, StatusBadge } from "@medusajs/ui"
import { useState, useEffect } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ComputerDesktop, ArrowPath } from "@medusajs/icons"

type ServerStatus = {
    name: string
    status: "connected" | "failed"
    error?: string
    toolsCount: number
    tools: any[]
}

const MCPPage = () => {
    const [functionJson, setFunctionJson] = useState<string>("{\n  \"mcpServers\": {}\n}")
    const [servers, setServers] = useState<ServerStatus[]>([])
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)

    // Fetch initial config
    const fetchConfig = () => {
        fetch("/admin/mcp/config")
            .then((res) => res.json())
            .then((data) => {
                if (data.config) {
                    setFunctionJson(JSON.stringify(data.config, null, 2))
                }
            })
            .catch((err) => console.error("Failed to load config", err))
    }

    useEffect(() => {
        fetchConfig()
        refreshStatus()
    }, [])

    const refreshStatus = () => {
        setLoading(true)
        fetch("/admin/mcp/tools")
            .then((res) => res.json())
            .then((data) => {
                if (data.servers) {
                    setServers(data.servers)
                }
            })
            .catch((err) => console.error("Failed to load status", err))
            .finally(() => setLoading(false))
    }

    const handleSave = async (jsonContent: string = functionJson, silent = false) => {
        if (!silent) setSaving(true)
        try {
            const parsed = JSON.parse(jsonContent)
            const res = await fetch("/admin/mcp/config", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed),
            })
            if (res.ok) {
                if (!silent) {
                    alert("Configuration saved!")
                    refreshStatus()
                    fetchConfig() // Reload to ensure sync
                }
            } else {
                if (!silent) alert("Failed to save configuration")
            }
        } catch (e: any) {
            if (!silent) alert("Invalid JSON: " + e.message)
        } finally {
            if (!silent) setSaving(false)
        }
    }

    const toggleServer = async (serverName: string, currentDisabledState: boolean) => {
        try {
            const config = JSON.parse(functionJson)
            if (config.mcpServers && config.mcpServers[serverName]) {
                // Toggle the disabled state
                config.mcpServers[serverName].disabled = !currentDisabledState

                const newJson = JSON.stringify(config, null, 2)
                setFunctionJson(newJson)

                // Save immediately
                await handleSave(newJson, true)
                refreshStatus()
            }
        } catch (e) {
            console.error("Failed to toggle server", e)
        }
    }

    return (
        <Container className="p-8 gap-y-8 flex flex-col min-h-screen bg-ui-bg-subtle">
            <div className="flex items-center justify-between">
                <div>
                    <Heading level="h1" className="text-2xl font-bold text-ui-fg-base">MCP Configuration</Heading>
                    <Text className="text-ui-fg-subtle">Manage your Model Context Protocol servers and tools.</Text>
                </div>
                <Button variant="secondary" onClick={refreshStatus}>
                    <ArrowPath className={loading ? "animate-spin" : ""} />
                    Refresh Status
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
                {/* Editor Column */}
                <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                        <Heading level="h2">Configuration (JSON)</Heading>
                        <Button
                            variant="primary"
                            onClick={() => handleSave(functionJson)}
                            isLoading={saving}
                        >
                            Save Configuration
                        </Button>
                    </div>
                    <Text className="text-sm text-ui-fg-muted">
                        Define your `mcpServers` here. Secrets should be handled via env vars if possible, strictly for dev/admin use.
                    </Text>
                    <Textarea
                        className="w-full h-[600px] font-mono text-sm"
                        value={functionJson}
                        onChange={(e) => setFunctionJson(e.target.value)}
                        spellCheck={false}
                        placeholder='{ "mcpServers": { ... } }'
                    />
                </div>

                {/* Status Column */}
                <div className="flex flex-col gap-4">
                    <Heading level="h2">Connected Servers</Heading>
                    {/* We read from config to show all defined servers, not just connected ones */}
                    {(() => {
                        let parsedConfig: any = {}
                        try { parsedConfig = JSON.parse(functionJson) } catch { }
                        const definedServers = Object.keys(parsedConfig.mcpServers || {})

                        if (definedServers.length === 0) {
                            return <Text className="text-ui-fg-muted italic">No servers defined in config.</Text>
                        }

                        return (
                            <div className="flex flex-col gap-4">
                                {definedServers.map((serverName) => {
                                    const serverConfig = parsedConfig.mcpServers[serverName]
                                    const isDisabled = serverConfig.disabled === true
                                    const runtimeStatus = servers.find(s => s.name === serverName)

                                    return (
                                        <Container key={serverName} className={`p-4 border transition-all ${isDisabled ? 'bg-ui-bg-subtle opacity-70 border-ui-border-transparent' : 'bg-ui-bg-base border-ui-border-base shadow-sm'}`}>
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="flex items-center gap-2">
                                                    <Heading level="h3" className="text-lg">{serverName}</Heading>

                                                    {isDisabled ? (
                                                        <StatusBadge color="grey">Disabled</StatusBadge>
                                                    ) : (
                                                        <StatusBadge color={runtimeStatus?.status === "connected" ? "green" : "red"}>
                                                            {runtimeStatus?.status || "Connecting..."}
                                                        </StatusBadge>
                                                    )}
                                                </div>

                                                <Button
                                                    size="small"
                                                    variant={isDisabled ? "secondary" : "transparent"}
                                                    className={!isDisabled ? "text-red-500 hover:text-red-700 hover:bg-red-50" : ""}
                                                    onClick={() => toggleServer(serverName, isDisabled)}
                                                >
                                                    {isDisabled ? "Enable" : "Disable"}
                                                </Button>
                                            </div>

                                            {runtimeStatus?.error && !isDisabled && (
                                                <div className="bg-red-500/10 text-red-500 p-2 rounded text-xs font-mono mb-2 break-all">
                                                    {runtimeStatus.error}
                                                </div>
                                            )}

                                            {!isDisabled && runtimeStatus && runtimeStatus.tools.length > 0 && (
                                                <div className="mt-2">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <Text className="text-xs font-semibold uppercase text-ui-fg-muted">Available Tools ({runtimeStatus.toolsCount})</Text>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-2 max-h-[200px] overflow-y-auto pr-1">
                                                        {runtimeStatus.tools.map((tool: any) => (
                                                            <div key={tool.name} className="p-2 bg-ui-bg-subtle rounded border border-ui-border-transparent hover:border-ui-border-base transition-colors">
                                                                <div className="font-mono text-xs font-bold text-ui-fg-base">{tool.name}</div>
                                                                <div className="text-xs text-ui-fg-subtle truncate">{tool.description}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </Container>
                                    )
                                })}
                            </div>
                        )
                    })()}
                </div>
            </div>
        </Container>
    )
}

export const config = defineRouteConfig({
    label: "MCP Config",
    icon: ComputerDesktop,
})

export default MCPPage
