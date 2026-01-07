"use client";

import React, { useState, useEffect } from "react";
import { api } from "@/services/api";
import { FirmwareFlasher } from "@/components/iot/FirmwareFlasher";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export default function FirmwareGenerationPage() {
    const [devices, setDevices] = useState<any[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadDevices = async () => {
            try {
                const data = await api.end_device.getAll();
                if (Array.isArray(data)) {
                    setDevices(data);
                }
            } catch (error) {
                console.error("Failed to load devices:", error);
            } finally {
                setLoading(false);
            }
        };

        loadDevices();
    }, []);

    const selectedDevice = devices.find(d => d.end_device_ID === selectedDeviceId || d.id?.toString() === selectedDeviceId);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Firmware Generation</h1>
                <p className="text-muted-foreground">
                    Select an end device and flash firmware directly to the hardware.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Device Selection</CardTitle>
                    <CardDescription>
                        Choose the target end device for firmware updates.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                        <Label htmlFor="device-select">Target Device</Label>
                        {loading ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" /> Loading devices...
                            </div>
                        ) : (
                            <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
                                <SelectTrigger id="device-select">
                                    <SelectValue placeholder="Select a device" />
                                </SelectTrigger>
                                <SelectContent>
                                    {devices.map((device) => (
                                        <SelectItem key={device.id || device.end_device_ID} value={device.end_device_ID || device.id?.toString()}>
                                            {device.end_device_name} ({device.end_device_ID})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                    </div>
                </CardContent>
            </Card>

            {/* Show Flasher even if no device is selected, or maybe require selection? 
          User said "below that there will be a window". It implies it's always there or appears after selection.
          I'll show it always, but maybe pass the ID.
      */}
            <div className="pt-4">
                <FirmwareFlasher endDeviceId={selectedDeviceId} />
            </div>
        </div>
    );
}
