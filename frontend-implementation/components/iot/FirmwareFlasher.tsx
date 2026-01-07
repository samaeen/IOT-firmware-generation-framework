"use client";

import React, { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Terminal, AlertCircle, CheckCircle2, Cpu, Upload } from "lucide-react";
import * as esptool from "esptool-js";

// Web Serial API types
interface SerialPort {
    open(options: { baudRate: number }): Promise<void>;
    close(): Promise<void>;
    writable: any;
    readable: any;
}

interface FirmwareFlasherProps {
    endDeviceId?: string | number;
}

export function FirmwareFlasher({ endDeviceId }: FirmwareFlasherProps) {
    const [port, setPort] = useState<SerialPort | null>(null);
    const [connected, setConnected] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [baudRate, setBaudRate] = useState("115200");
    const [file, setFile] = useState<File | null>(null);
    const [flashing, setFlashing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [chipType, setChipType] = useState<string | null>(null);
    const [macAddress, setMacAddress] = useState<string | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);
    const esploaderRef = useRef<any>(null);
    const transportRef = useRef<any>(null);

    // Auto-scroll logs
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [logs]);

    const addLog = (msg: string) => {
        setLogs((prev) => [...prev, msg]);
    };

    const handleConnect = async () => {
        if (port) {
            // Disconnect
            try {
                await port.close();
                setPort(null);
                setConnected(false);
                setChipType(null);
                setMacAddress(null);
                addLog("Disconnected.");
            } catch (e) {
                addLog(`Error disconnecting: ${e}`);
            }
            return;
        }

        try {
            const nav = navigator as any;
            if (!nav.serial) {
                addLog("Web Serial API not supported in this browser.");
                return;
            }

            const selectedPort = await nav.serial.requestPort();
            setPort(selectedPort);

            await selectedPort.open({ baudRate: parseInt(baudRate) });
            setConnected(true);
            addLog("Port opened.");

            // Initialize ESPLoader
            const terminal = {
                clean: () => setLogs([]),
                writeLine: (data: string) => addLog(data),
                write: (data: string) => addLog(data),
            };

            try {
                // @ts-ignore
                transportRef.current = new esptool.Transport(selectedPort);
                // @ts-ignore
                esploaderRef.current = new (esptool.ESPLoader as any)(
                    transportRef.current,
                    parseInt(baudRate),
                    terminal
                );

                addLog("Connecting to ESP...");
                await esploaderRef.current.main_fn();
                await esploaderRef.current.flash_id();

                setChipType(esploaderRef.current.chip.CHIP_NAME);
                setMacAddress(esploaderRef.current.chip.macAddr);

                addLog("Connected to " + esploaderRef.current.chip.CHIP_NAME);
            } catch (e: any) {
                addLog(`Error initializing ESP Loader: ${e.message}`);
                setConnected(false);
                await selectedPort.close();
                setPort(null);
            }

        } catch (e: any) {
            addLog(`Connection failed: ${e.message}`);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setFile(e.target.files[0]);
        }
    };

    const handleFlash = async () => {
        if (!file || !esploaderRef.current) return;

        setFlashing(true);
        setProgress(0);
        addLog(`Starting flash of ${file.name}...`);

        try {
            const fileReader = new FileReader();
            fileReader.onload = async (e) => {
                if (!e.target?.result) return;

                const contents = e.target.result as ArrayBuffer;

                try {
                    // Assuming 0x10000 offset for app (standard for many setups, but configurable)
                    // For simplicity in this generic flasher, we might need an offset input or assume 0x0 / 0x10000
                    // esptool-js usually takes an array of file configs

                    const fileArray = [
                        { data: new Uint8Array(contents), address: 0x10000 } // Default offset, maybe make this configurable? 
                    ];

                    // Re-initialize loader with file info if needed or just call write_flash
                    await esploaderRef.current.write_flash(
                        fileArray,
                        'keep', // flash_size
                        'keep', // flash_mode
                        'keep', // flash_freq
                        false, // erase_all
                        true, // compress
                        (fileIndex: number, written: number, total: number) => {
                            const p = Math.round((written / total) * 100);
                            setProgress(p);
                        },
                        (image: string) => {
                            // Image hash calculation callback
                        }
                    );
                    addLog("Flashing complete!");
                } catch (e: any) {
                    addLog(`Flashing error: ${e.message}`);
                }
                setFlashing(false);
            };

            fileReader.readAsArrayBuffer(file);

        } catch (e: any) {
            addLog(`Error preparing file: ${e.message}`);
            setFlashing(false);
        }
    };

    const handleReset = async () => {
        if (transportRef.current) {
            await transportRef.current.setDTR(false);
            await transportRef.current.setRTS(true);
            await new Promise(r => setTimeout(r, 100));
            await transportRef.current.setRTS(false);
            addLog("Reset signal sent.");
        }
    }

    return (
        <Card className="w-full h-full flex flex-col shadow-md border-border/40">
            <CardHeader className="pb-4 border-b">
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle className="text-xl flex items-center gap-2">
                            <Cpu className="h-5 w-5 text-primary" />
                            ESP Flasher Tool
                        </CardTitle>
                        <CardDescription>
                            Flash firmware directly from the browser using Web Serial API
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge variant={connected ? "success" : "secondary"} className="text-sm px-3 py-1">
                            {connected ? (
                                <span className="flex items-center gap-1">
                                    <CheckCircle2 className="h-3 w-3" /> Connected
                                </span>
                            ) : (
                                <span className="flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3" /> Disconnected
                                </span>
                            )}
                        </Badge>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="flex-1 p-0 flex flex-col md:flex-row h-[500px]">
                {/* Controls Side */}
                <div className="w-full md:w-1/3 p-4 border-r flex flex-col gap-6 bg-muted/10 h-full overflow-y-auto">

                    <div className="space-y-2">
                        <Label>Connection Settings</Label>
                        <div className="flex gap-2">
                            <Select value={baudRate} onValueChange={setBaudRate} disabled={connected}>
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Baud Rate" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="115200">115200</SelectItem>
                                    <SelectItem value="230400">230400</SelectItem>
                                    <SelectItem value="460800">460800</SelectItem>
                                    <SelectItem value="921600">921600</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <Button
                            variant={connected ? "destructive" : "default"}
                            className="w-full"
                            onClick={handleConnect}
                        >
                            {connected ? "Disconnect" : "Connect Device"}
                        </Button>
                    </div>

                    {connected && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="p-3 bg-card rounded-md border shadow-sm space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Chip Type:</span>
                                    <span className="font-medium">{chipType || "Unknown"}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">MAC Address:</span>
                                    <span className="font-medium font-mono text-xs">{macAddress || "Unknown"}</span>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <Label>Firmware File</Label>
                                <div className="grid w-full max-w-sm items-center gap-1.5">
                                    <Input id="firmware" type="file" onChange={handleFileChange} disabled={flashing} />
                                </div>
                            </div>

                            <div className="pt-2 space-y-2">
                                <Button
                                    onClick={handleFlash}
                                    disabled={!file || flashing}
                                    className="w-full"
                                >
                                    {flashing ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Flashing {progress}%
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="mr-2 h-4 w-4" />
                                            Start Flashing
                                        </>
                                    )}
                                </Button>
                                <Button
                                    onClick={handleReset}
                                    variant="outline"
                                    className="w-full"
                                >
                                    Reset Device
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Terminal Side */}
                <div className="flex-1 flex flex-col min-h-0 bg-black text-green-400 font-mono text-sm">
                    <div className="p-2 border-b border-white/10 bg-white/5 flex justify-between items-center text-xs">
                        <span className="flex items-center gap-2">
                            <Terminal className="h-3 w-3" />
                            Terminal Output
                        </span>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 hover:bg-white/10 text-white/50"
                            onClick={() => setLogs([])}
                            title="Clear Logs"
                        >
                            <span className="sr-only">Clear</span>
                            <span className="text-[10px]">CLR</span>
                        </Button>
                    </div>
                    <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                        <div className="space-y-1">
                            {logs.length === 0 && (
                                <div className="text-white/30 italic">Ready to connect...</div>
                            )}
                            {logs.map((log, i) => (
                                <div key={i} className="break-all whitespace-pre-wrap">{log}</div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            </CardContent>
        </Card>
    );
}
