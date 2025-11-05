import { Ollama } from "ollama";
import * as readline from "readline";
import { MODELO, PROMPT, USUARIO, ASISTENTE } from "../utils/promt";

/**
 * Representa un mensaje en el historial de conversación
 */
interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Opciones de configuración para el modelo de lenguaje
 */
interface ModelOptions {
  /** Controla la creatividad: 0 = precisa, >1 = más aleatoria */
  temperature: number;
  /** Nucleus sampling: usa solo tokens cuya probabilidad acumulada sea ≥ p */
  top_p: number;
  /** Limita a los k tokens más probables */
  top_k: number;
  /** Penaliza repeticiones; >1 reduce frases repetidas */
  repeat_penalty: number;
}

/** Comandos que finalizan la conversación */
const EXIT_COMMANDS: readonly string[] = ["exit", "salir", "quit", "q", ""] as const;

/** Mensaje de bienvenida inicial */
const WELCOME_MESSAGE = `${ASISTENTE} Salve, viajero. ¿Qué ventura trae a vuestra merced ante mi humilde presencia?`;

/** Mensaje de despedida */
const FAREWELL_MESSAGE = "🎶 ¡Adiós buen señor! 🎶";

/** Configuración óptima del modelo para conversación narrativa */
const MODEL_OPTIONS: ModelOptions = {
  temperature: 0.6,
  top_p: 0.9,
  top_k: 40,
  repeat_penalty: 1.1,
};

/**
 * Verifica si el input del usuario es un comando de salida
 * @param input - Texto ingresado por el usuario
 * @returns true si es un comando de salida
 */
function isExitCommand(input: string): boolean {
  return EXIT_COMMANDS.includes(input.toLowerCase().trim());
}


/**
 * Genera una respuesta del asistente usando el modelo de lenguaje
 * @param ollama - Instancia del cliente Ollama
 * @param messages - Historial de mensajes de la conversación
 * @param userInput - Mensaje actual del usuario
 * @returns Contenido de la respuesta generada
 */
async function generateResponse(
  ollama: Ollama,
  messages: Message[],
  userInput: string
): Promise<string> {
  const stream = await ollama.chat({
    model: MODELO,
    messages: [
      ...messages,
      { role: "system", content: PROMPT },
      { role: "user", content: userInput },
    ],
    stream: true,
    options: MODEL_OPTIONS,
  });

  return processStreamingResponse(stream);
}

/**
 * Procesa la respuesta del modelo en modo streaming
 * @param stream - Stream de respuesta del modelo
 * @returns Contenido completo de la respuesta
 */
async function processStreamingResponse(
  stream: AsyncIterable<any>
): Promise<string> {
  let responseContent = "";

  process.stdout.write(ASISTENTE);

  for await (const chunk of stream) {
    if (chunk.message?.content) {
      const responseChunk = chunk.message.content;
      process.stdout.write(responseChunk);
      responseContent += responseChunk;
    }
  }

  console.log("\n");
  return responseContent;
}


/**
 * Maneja una ronda de conversación con el usuario
 * @param rl - Interfaz de readline
 * @param ollama - Instancia del cliente Ollama
 * @param messages - Historial de mensajes de la conversación
 */
function handleConversationTurn(
  rl: readline.Interface,
  ollama: Ollama,
  messages: Message[]
): void {
  rl.question(USUARIO, async (userInput: string) => {
    if (isExitCommand(userInput)) {
      console.log(FAREWELL_MESSAGE);
      rl.close();
      return;
    }

    const responseContent = await generateResponse(ollama, messages, userInput);

    // Agregar el intercambio al historial de conversación
    messages.push(
      { role: "user", content: userInput },
      { role: "assistant", content: responseContent }
    );

    handleConversationTurn(rl, ollama, messages);
  });
}

/**
 * Punto de entrada principal de la aplicación
 * Inicializa un chatbot conversacional con personalidad de narrador épico
 */
async function main(): Promise<void> {
  const ollama = new Ollama();
  const messages: Message[] = [];

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log(WELCOME_MESSAGE);
  handleConversationTurn(rl, ollama, messages);
}

main().catch((error: Error) => {
  console.error("Error fatal en la aplicación:", error.message);
  process.exit(1);
});
