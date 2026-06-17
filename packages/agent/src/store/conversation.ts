import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { ChatMessage, ConversationStore } from "../types.js";

const DATA_DIR = path.join(os.homedir(), ".rick");
const STORE_FILE = path.join(DATA_DIR, "conversations.json");

type StoreData = Record<string, ChatMessage[]>;

export class FileConversationStore implements ConversationStore {
  private data: StoreData = {};

  constructor() {
    this.load();
  }

  getMessages(sessionId: string): ChatMessage[] {
    return this.data[sessionId] ?? [];
  }

  appendMessage(sessionId: string, message: ChatMessage): void {
    if (!this.data[sessionId]) {
      this.data[sessionId] = [];
    }
    this.data[sessionId].push(message);
    this.save();
  }

  clear(sessionId: string): void {
    delete this.data[sessionId];
    this.save();
  }

  private load(): void {
    try {
      if (fs.existsSync(STORE_FILE)) {
        this.data = JSON.parse(fs.readFileSync(STORE_FILE, "utf-8"));
      }
    } catch {
      this.data = {};
    }
  }

  private save(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(this.data, null, 2));
  }
}
