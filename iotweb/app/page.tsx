"use client";

import { useEffect, useState } from "react";
import mqtt from "mqtt";
import {
  Card,
  CardBody,
  CardHeader,
  Button,
  Chip,
  Progress,
  Divider,
} from "@heroui/react";
import { 
  Droplets, 
  ThermometerSun, 
  Waves, 
  Zap, 
  Settings2, 
  Wifi, 
  WifiOff,
  AlertTriangle 
} from "lucide-react";

export default function Home() {
  const [data, setData] = useState({
    temp: 0,
    hum: 0,
    level: 0,
    pump: "OFF",
    mode: "AUTO",
  });

  const [status, setStatus] = useState("Connexion...");
  const [client, setClient] = useState<any>(null);
  
  // NOUVEAU : État pour le message d'erreur
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const mqttClient = mqtt.connect("ws://broker.emqx.io:8083/mqtt");

    mqttClient.on("connect", () => {
      setStatus("Connecté");
      mqttClient.subscribe("projet/irrigation/data");
    });

    mqttClient.on("message", (topic, message) => {
      if (topic === "projet/irrigation/data") {
        try {
          setData(JSON.parse(message.toString()));
        } catch (e) {
          console.error("JSON error", e);
        }
      }
    });

    mqttClient.on("error", () => setStatus("Erreur"));
    mqttClient.on("close", () => setStatus("Déconnecté"));

    setClient(mqttClient);

    return () => {
      if (mqttClient) mqttClient.end();
    };
  }, []);

  // --- LOGIQUE INTELLIGENTE DE COMMANDE ---
  const sendCommand = (cmd: string) => {
    // 1. SÉCURITÉ : Vérification du niveau d'eau
    if (cmd === "ON" && Number(data.level) < 20) {
      // Si on essaie d'allumer alors que c'est vide -> ERREUR
      setErrorMessage("⛔ ACTION REFUSÉE : Le réservoir est vide ! Remplissez-le d'abord.");
      
      // On efface le message après 4 secondes
      setTimeout(() => setErrorMessage(""), 4000);
      return; // On arrête tout, on n'envoie rien à l'ESP32
    }

    // 2. Si tout est OK, on envoie la commande
    if (client) {
      setErrorMessage(""); // On efface les erreurs précédentes
      client.publish("projet/irrigation/cmd", cmd);
      
      if (cmd === "AUTO") setData((prev) => ({ ...prev, mode: "AUTO" }));
      if (cmd === "ON") setData((prev) => ({ ...prev, pump: "ON", mode: "MANUEL" }));
      if (cmd === "OFF") setData((prev) => ({ ...prev, pump: "OFF", mode: "MANUEL" }));
    }
  };

  const isAuto = data.mode === "AUTO";
  const isManualOn = !isAuto && data.pump === "ON";
  const isManualOff = !isAuto && data.pump === "OFF";
  const isCritical = Number(data.level) < 20;

  return (
    <main className="min-h-screen bg-[url('https://images.unsplash.com/photo-1550989460-0adf9ea622e2?q=80&w=2574&auto=format&fit=crop')] bg-cover bg-center p-6 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm z-0"></div>

      <div className="w-full max-w-5xl z-10 space-y-8">
        
        {/* NOUVEAU : Message d'erreur Flottant (Pop-up) */}
        {errorMessage && (
          <div className="fixed top-10 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-8 py-4 rounded-full shadow-2xl flex items-center gap-3 animate-bounce z-50">
            <AlertTriangle size={28} className="text-yellow-300" />
            <span className="font-bold text-lg">{errorMessage}</span>
          </div>
        )}

        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-center text-white mb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
              <Zap className="text-yellow-400 fill-yellow-400" size={32} />
              Système  <span className="text-green-400">d’Arrosage</span>
            </h1>
            <p className="text-gray-200 mt-2 opacity-80">Panneau de contrôle IoT temps réel</p>
          </div>
          
          <Chip
            startContent={status === "Connecté" ? <Wifi size={18} /> : <WifiOff size={18} />}
            variant="shadow"
            color={status === "Connecté" ? "success" : "danger"}
            className="mt-4 md:mt-0 px-4 py-2 capitalize font-bold"
          >
            {status}
          </Chip>
        </div>

        {/* GRID DES CAPTEURS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl hover:scale-105 transition-transform">
            <CardBody className="flex flex-row items-center justify-between p-6">
              <div>
                <p className="text-sm text-gray-500 font-semibold uppercase">Température</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-gray-800">{data.temp}</span>
                  <span className="text-xl text-gray-500">°C</span>
                </div>
              </div>
              <div className="p-3 bg-orange-100 rounded-2xl text-orange-500">
                <ThermometerSun size={32} />
              </div>
            </CardBody>
          </Card>

          <Card className="bg-white/90 backdrop-blur-md border-none shadow-2xl hover:scale-105 transition-transform">
            <CardBody className="flex flex-row items-center justify-between p-6">
              <div>
                <p className="text-sm text-gray-500 font-semibold uppercase">Humidité Air</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold text-gray-800">{data.hum}</span>
                  <span className="text-xl text-gray-500">%</span>
                </div>
              </div>
              <div className="p-3 bg-blue-100 rounded-2xl text-blue-500">
                <Droplets size={32} />
              </div>
            </CardBody>
          </Card>

          <Card className={`backdrop-blur-md border-none shadow-2xl transition-transform hover:scale-105 ${isCritical ? 'bg-red-50/90' : 'bg-white/90'}`}>
            <CardBody className="p-6">
              <div className="flex flex-row items-center justify-between mb-4">
                <div>
                  <p className="text-sm text-gray-500 font-semibold uppercase">Réservoir Eau</p>
                  <div className="flex items-baseline gap-1">
                    <span className={`text-4xl font-bold ${isCritical ? 'text-red-600' : 'text-gray-800'}`}>
                      {data.level}
                    </span>
                    <span className="text-xl text-gray-500">%</span>
                  </div>
                </div>
                <div className={`p-3 rounded-2xl ${isCritical ? 'bg-red-200 text-red-600' : 'bg-cyan-100 text-cyan-600'}`}>
                  <Waves size={32} />
                </div>
              </div>
              <Progress 
                aria-label="Water Level" 
                value={Number(data.level)} 
                color={isCritical ? "danger" : "primary"}
                className="h-3"
              />
              {isCritical && <p className="text-xs text-red-600 mt-2 font-black animate-pulse flex items-center gap-1"><AlertTriangle size={12}/> NIVEAU CRITIQUE - POMPE BLOQUÉE</p>}
            </CardBody>
          </Card>
        </div>

        {/* PANNEAU DE CONTRÔLE */}
        <Card className="bg-white/80 backdrop-blur-xl shadow-2xl border-t-4 border-green-500">
          <CardHeader className="flex gap-3 px-6 pt-6">
            <Settings2 size={24} className="text-gray-600"/>
            <div className="flex flex-col">
              <p className="text-xl font-bold text-gray-800">Panneau de Commande</p>
              <p className="text-small text-gray-500">Mode: <span className="font-bold uppercase text-green-600">{data.mode}</span></p>
            </div>
          </CardHeader>
          <Divider/>
          <CardBody className="flex flex-col md:flex-row gap-6 p-8 items-center justify-center">
            
            <Button 
              className={`w-full md:w-40 h-16 text-lg font-bold shadow-lg transition-all 
                ${isManualOn ? 'ring-4 ring-green-300 scale-105' : 'opacity-80'}
                ${isCritical ? 'opacity-50 cursor-not-allowed grayscale' : ''} 
              `}
              color="success" 
              variant={isManualOn ? "solid" : "flat"}
              startContent={<Zap size={24} fill={isManualOn ? "currentColor" : "none"} />}
              onPress={() => sendCommand("ON")}
              // Optionnel : Désactiver nativement le bouton aussi
              // isDisabled={isCritical} 
            >
              START
            </Button>

            <Button 
              className={`w-full md:w-40 h-16 text-lg font-bold shadow-lg transition-all ${isManualOff ? 'ring-4 ring-red-300 scale-105' : 'opacity-80'}`}
              color="danger" 
              variant={isManualOff ? "solid" : "flat"}
              startContent={<WifiOff size={24} />}
              onPress={() => sendCommand("OFF")}
            >
              STOP
            </Button>

            <div className="h-12 w-[1px] bg-gray-300 hidden md:block mx-4"></div>

            <Button 
              className={`w-full md:w-40 h-16 text-lg font-bold shadow-lg transition-all ${isAuto ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-80'}`}
              color="warning" 
              variant={isAuto ? "solid" : "ghost"}
              startContent={<Settings2 size={24} className={isAuto ? "animate-spin-slow" : ""} />}
              onPress={() => sendCommand("AUTO")}
            >
              AUTO
            </Button>

          </CardBody>
        </Card>

      </div>
    </main>
  );
}