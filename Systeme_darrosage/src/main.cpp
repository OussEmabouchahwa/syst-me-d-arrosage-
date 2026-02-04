#include <WiFi.h>
#include <PubSubClient.h> 
#include <DHT.h>
#include <LiquidCrystal.h>
#include <ArduinoJson.h>  

// --- Configuration Hardware ---
LiquidCrystal lcd(4, 15, 5, 19, 21, 22);
#define RELAY_PIN    18
#define WLEVEL_PIN   35
#define DHT_PIN      14
DHT dht(DHT_PIN, DHT22);

// --- Configuration WiFi & MQTT ---
const char* ssid = "Wokwi-GUEST";
const char* password = "";
// On utilise un broker public gratuit pour le test
const char* mqtt_server = "broker.emqx.io"; 

WiFiClient espClient;
PubSubClient client(espClient);

// Topics (Canaux de communication)
const char* topic_data = "projet/irrigation/data"; // ESP -> React
const char* topic_cmd  = "projet/irrigation/cmd";  // React -> ESP

// Variables
long lastMsg = 0;
bool manual_mode = false;
bool pump_state = false;

void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("Connexion au WiFi... ");
  WiFi.begin(ssid, password, 6);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("Connecté!");
}

// Fonction qui reçoit les messages du Dashboard React
void callback(char* topic, byte* payload, unsigned int length) {
  String message;
  for (int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  Serial.print("Message reçu du Dashboard: ");
  Serial.println(message);

  // Logique de commande
  if (message == "ON") {
    pump_state = true;
    manual_mode = true; // On passe en manuel
  } else if (message == "OFF") {
    pump_state = false;
    manual_mode = true;
  } else if (message == "AUTO") {
    manual_mode = false; // Retour au mode automatique
  }
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Connexion au MQTT...");
    if (client.connect("ESP32Client_Unique123")) { // ID Unique
      Serial.println("Connecté!");
      client.subscribe(topic_cmd); // On écoute les ordres
    } else {
      Serial.print("Echec, rc=");
      Serial.print(client.state());
      delay(5000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(WLEVEL_PIN, INPUT);
  dht.begin();
  lcd.begin(16, 2);
  
  setup_wifi();
  client.setServer(mqtt_server, 1884);
  client.setCallback(callback);
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  // Lecture des capteurs
  int raw_level = analogRead(WLEVEL_PIN);
  int wlevel = map(raw_level, 0, 4095, 0, 100);
  float h = dht.readHumidity();
  float t = dht.readTemperature();

  // Logique Automatique (Si PAS en mode manuel)
  if (!manual_mode) {
    if (h < 45 && wlevel > 20) {
      pump_state = true;
    } else {
      pump_state = false;
    }
    // Sécurité critique 
    if (wlevel < 20) pump_state = false;
  }

  // Application de l'état
  digitalWrite(RELAY_PIN, pump_state ? HIGH : LOW);

  // Envoi des données au React toutes les 2 secondes
  long now = millis();
  if (now - lastMsg > 2000) {
    lastMsg = now;
    
    // Création du JSON
    StaticJsonDocument<200> doc;
    doc["temp"] = t;
    doc["hum"] = h;
    doc["level"] = wlevel;
    doc["pump"] = pump_state ? "ON" : "OFF";
    doc["mode"] = manual_mode ? "MANUEL" : "AUTO";

    char buffer[256];
    serializeJson(doc, buffer);
    
    // Publication
    client.publish(topic_data, buffer);
    
    // Mise à jour LCD Local
    lcd.setCursor(0, 0);
    lcd.print("T:"); lcd.print((int)t); lcd.print(" H:"); lcd.print((int)h);
    lcd.setCursor(0, 1);
    lcd.print("P:"); lcd.print(pump_state ? "ON " : "OFF");
  }
}