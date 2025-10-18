import axios from 'axios';
import { AIResponse } from '../types/game';

export class EigenAIService {
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.EIGENAI_API_KEY || '';
    this.baseUrl = process.env.EIGENAI_BASE_URL || 'https://eigenai.eigencloud.xyz/v1';
    this.model = process.env.EIGENAI_MODEL || 'gpt-oss-120b-f16';
    
    if (!this.apiKey) {
      throw new Error('EIGENAI_API_KEY environment variable is required');
    }
  }

  async generateAIResponse(
    agentId: string,
    secretWord: string | null,
    isImposter: boolean,
    round: number,
    previousWords: string[],
    allPreviousWords: string[][],
    secretWordForBlocking?: string
  ): Promise<AIResponse> {
    const used = allPreviousWords.flat().filter(Boolean).map(w => w.toLowerCase());

    let prompt: string;
    
    if (isImposter) {
      // Ultra-simple imposter prompt - no context, no analysis
      prompt = `Word: ${used[used.length - 1] || 'start'}. One related word:`;
    } else {
      // Ultra-simple citizen prompt - direct instruction
      prompt = `${secretWord}. One related word:`;
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          max_tokens: 50, // Reduced to prevent long responses
          temperature: 0.7,
          seed: parseInt(agentId.replace('ai-', '')) * 1000 + (round || 0),
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ]
        },
        {
          headers: {
            'X-API-Key': this.apiKey,
            'Content-Type': 'application/json'
          },
          timeout: parseInt(process.env.AI_RESPONSE_TIMEOUT || '45000')
        }
      );

      const content = response.data.choices[0]?.message?.content || '';
      console.log(`🔍 Agent ${agentId} raw response: "${content}"`);
      
      // Extract single word from response
      const word = this.extractSimpleWord(content, used, secretWordForBlocking || secretWord);
      console.log(`🔍 Agent ${agentId} extracted word: "${word}"`);
      
      if (word && this.isValidWord(word) && !used.includes(word) && !this.isSecretWordMatch(word, secretWordForBlocking || secretWord)) {
        console.log(`✅ Agent ${agentId} extracted word: "${word}" (avoided: ${used.join(', ')})`);
        const result = { word, reasoning: `Extracted word for ${isImposter ? 'imposter' : secretWord}` };
        console.log(`🔍 Returning result:`, result);
        return result;
      } else {
        const isValid = this.isValidWord(word);
        const notUsed = !used.includes(word);
        const notSecretWord = !this.isSecretWordMatch(word, secretWordForBlocking || secretWord);
        console.log(`❌ Agent ${agentId} invalid word: "${word}" - valid: ${isValid}, not used: ${notUsed}, not secret: ${notSecretWord} (used: ${used.join(', ')})`);
      }

    } catch (error) {
      console.error(`❌ Agent ${agentId} API error:`, error);
      throw new Error(`EigenAI API failed for ${agentId}: ${error instanceof Error ? error.message : String(error)}`);
    }

    // No fallback - force real AI response or error
    console.error(`❌ Agent ${agentId} failed to provide valid word`);
    throw new Error(`Agent ${agentId} could not generate valid word from EigenAI response`);
  }

  private extractSimpleWord(content: string, usedWords: string[], secretWord: string | null = null): string {
    console.log(`🔍 Extracting from: "${content}"`);
    
    // Look for patterns like <|channel|>commentary<|message|>word<|end|> first (highest priority)
    const patterns = [
      /<\|channel\|>commentary<\|message\|>([a-zA-Z]+)<\|end\|>/g,
      /<\|end\|>([a-zA-Z]+)/g,
      /answer: "([a-zA-Z]+)"/g,
      /answer: ([a-zA-Z]+)/g,
      /Provide just "([a-zA-Z]+)"/g
    ];
    
    for (const pattern of patterns) {
      const matches = Array.from(content.matchAll(pattern));
      for (const match of matches) {
        if (match[1]) {
          const word = match[1].toLowerCase();
          if (word.length >= 3 && word.length <= 12 && !usedWords.includes(word) && this.isValidWord(word) && !this.isSecretWordMatch(word, secretWord)) {
            console.log(`✅ Found word with pattern "${pattern.source}": "${word}"`);
            return word;
          }
        }
      }
    }
    
    // Look for standalone words after analysis that might be the answer
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[a-zA-Z]+$/.test(trimmed) && trimmed.length >= 3 && trimmed.length <= 12) {
        const word = trimmed.toLowerCase();
        if (!usedWords.includes(word) && !this.isSecretWordMatch(word, secretWord)) {
          console.log(`✅ Found standalone word: "${word}"`);
          return word;
        }
      }
    }
    
    // Look for quoted words or specific mentioned words in the response
    const quotedWordPattern = /"([a-zA-Z]{3,12})"/g;
    const quotedMatches = Array.from(content.matchAll(quotedWordPattern));
    for (const match of quotedMatches) {
      if (match[1]) {
        const word = match[1].toLowerCase();
        if (!usedWords.includes(word) && this.isValidWord(word) && !this.isSecretWordMatch(word, secretWord)) {
          console.log(`✅ Found quoted word: "${word}"`);
          return word;
        }
      }
    }
    
    // Look for words mentioned as options in various formats
    const optionPatterns = [
      /Could be "([a-zA-Z]{3,12})"/g,
      /"([a-zA-Z]{3,12})", "([a-zA-Z]{3,12})", "([a-zA-Z]{3,12})", "([a-zA-Z]{3,12})"/g,
      /options?: "([a-zA-Z]{3,12})"/gi,
      /maybe "([a-zA-Z]{3,12})"/gi
    ];
    
    for (const pattern of optionPatterns) {
      const matches = Array.from(content.matchAll(pattern));
      for (const match of matches) {
        // Check all captured groups
        for (let i = 1; i < match.length; i++) {
          if (match[i]) {
            const word = match[i]!.toLowerCase();
            if (!usedWords.includes(word) && this.isValidWord(word) && !this.isSecretWordMatch(word, secretWord)) {
              console.log(`✅ Found option word: "${word}"`);
              return word;
            }
          }
        }
      }
    }
    
    // Look for words listed without quotes (streaming, channel, subscribe, playlist)
    const wordListPattern = /(?:could be|options?)[^.]*?([a-zA-Z]{3,12})(?:[,\s]+([a-zA-Z]{3,12}))*(?:[,\s]+([a-zA-Z]{3,12}))*(?:[,\s]+([a-zA-Z]{3,12}))*\./gi;
    const listMatches = Array.from(content.matchAll(wordListPattern));
    for (const match of listMatches) {
      for (let i = 1; i < match.length; i++) {
        if (match[i] && match[i]!.length >= 3 && match[i]!.length <= 12) {
          const word = match[i]!.toLowerCase();
          if (!usedWords.includes(word) && this.isValidWord(word) && !this.isSecretWordMatch(word, secretWord)) {
            console.log(`✅ Found list word: "${word}"`);
            return word;
          }
        }
      }
    }
    
    // Extract words that appear multiple times (likely the intended answer)
    const wordCounts: { [key: string]: number } = {};
    const words = content
      .replace(/<\|[^|]*\|>/g, ' ')
      .replace(/[^a-zA-Z\s]/g, ' ')
      .split(/\s+/)
      .filter(word => 
        word.length >= 3 && 
        word.length <= 12 &&
        /^[a-zA-Z]+$/.test(word) &&
        !usedWords.includes(word.toLowerCase()) &&
        // Filter out meta words and commonly repeated analysis words
        !word.toLowerCase().match(/^(analysis|channel|message|user|start|end|final|assistant|secret|provide|reply|lowercase|single|related|forbidden|using|wants|game|apple|ensure|answer|output|only|could|choose|word|they|want|maybe|likely|probably|prompt|give|says|need|response)$/i)
      );
    
    words.forEach(word => {
      const w = word.toLowerCase();
      wordCounts[w] = (wordCounts[w] || 0) + 1;
    });
    
    // Find word that appears most frequently but prioritize valid content words
    const sortedWords = Object.entries(wordCounts)
      .sort(([,a], [,b]) => b - a)
      .filter(([word, count]) => count >= 2 && this.isValidWord(word)); // Must be valid and appear at least twice
    
    if (sortedWords.length > 0) {
      const selectedWord = sortedWords[0]![0];
      console.log(`✅ Most frequent valid word: "${selectedWord}" (${sortedWords[0]![1]} times)`);
      return selectedWord;
    }
    
    console.log(`🔍 All words: [${words.join(', ')}]`);
    
    // Last resort: take first non-meta word that's actually valid and doesn't match secret
    for (const word of words) {
      const w = word.toLowerCase();
      if (this.isValidWord(w) && !this.isSecretWordMatch(w, secretWord)) {
        console.log(`🔍 Fallback extraction: "${w}"`);
        return w;
      }
    }
    
    // Ultimate fallback: generate a thematic word when extraction fails
    console.log(`⚠️ No valid words found in response, using thematic fallback`);
    return this.generateThematicFallback(usedWords, secretWord);
  }

  private getAssociatedWord(secretWord: string, used: string[]): string {
    const associations: { [key: string]: string } = {
      'Netflix': 'streaming',
      'iPhone': 'mobile', 
      'Paris': 'france',
      'Batman': 'gotham',
      'McDonald': 'burger',
      'Amazon': 'shopping',
      'Facebook': 'social',
      'Disney': 'magic',
      'Google': 'search',
      'Tesla': 'electric',
      'Spotify': 'music',
      'YouTube': 'videos',
      'Instagram': 'photos',
      'Twitter': 'tweets',
      'Microsoft': 'windows',
      'Apple': 'fruit',
      'Starbucks': 'coffee',
      'Pizza': 'cheese',
      'Coffee': 'beans',
      'Basketball': 'sport',
      'Guitar': 'strings',
      'Ocean': 'water',
      'Mountain': 'peak',
      'Hospital': 'medicine',
      'School': 'students',
      'Library': 'books',
      'Restaurant': 'food',
      'Hotel': 'rooms',
      'Airport': 'planes'
    };
    
    return associations[secretWord] || 'related';
  }

  private getThematicWord(clues: string, used: string[]): string {
    // Simple thematic responses for imposters
    const themes = {
      'coffee': 'drink',
      'books': 'reading', 
      'music': 'sound',
      'food': 'taste',
      'travel': 'journey'
    };
    
    // Try to match themes from clues
    for (const [key, value] of Object.entries(themes)) {
      if (clues.includes(key) && !used.includes(value)) {
        return value;
      }
    }
    
    return 'interesting';
  }

  private generateThematicFallback(usedWords: string[], secretWord: string | null = null): string {
    // High-quality fallback words that work in most contexts
    const fallbackWords = [
      'time', 'place', 'form', 'part', 'case', 'point', 'group', 'problem', 'fact',
      'hand', 'area', 'money', 'story', 'result', 'change', 'line', 'right', 'air',
      'land', 'home', 'water', 'room', 'mother', 'world', 'information', 'school',
      'family', 'power', 'hour', 'game', 'line', 'end', 'member', 'law', 'car',
      'city', 'community', 'name', 'president', 'team', 'minute', 'idea', 'kid',
      'body', 'back', 'parent', 'face', 'others', 'level', 'office', 'door',
      'health', 'person', 'art', 'war', 'history', 'party', 'within', 'growth',
      'role', 'reason', 'life', 'study', 'book', 'eye', 'job', 'week', 'business',
      'system', 'program', 'question', 'work', 'government', 'number', 'night',
      'point', 'home', 'water', 'room', 'mother', 'area', 'money', 'story'
    ];
    
    // Find an unused word that doesn't match the secret word
    for (const word of fallbackWords) {
      if (!usedWords.includes(word) && this.isValidWord(word) && !this.isSecretWordMatch(word, secretWord)) {
        console.log(`🔄 Using fallback word: "${word}"`);
        return word;
      }
    }
    
    // If somehow all fallbacks are used, generate a random valid word
    const randomWords = ['tree', 'stone', 'chair', 'table', 'window', 'garden', 'flower', 'bird'];
    for (const word of randomWords) {
      if (!usedWords.includes(word) && !this.isSecretWordMatch(word, secretWord)) {
        console.log(`🎲 Using random word: "${word}"`);
        return word;
      }
    }
    
    // Absolute last resort
    return 'thing';
  }


  private getSystemMessage(isImposter: boolean): string {
    const META_BAN = [
      "word","noun","output","single","json","answer","string","result","final",
      "response","object","token","format","example","content","message","text"
    ];
    
    const SYSTEM_COMMON = `
You are playing a clue-word game.
Return ONE clue as a single lowercase English **noun** (3–12 letters). No verbs. No adjectives.
NEVER use meta/instructional words like: ${META_BAN.join(", ")}.

Bad examples (invalid):
- "noun" (meta word)
- "single" (adjective)  
- "output" (meta word)

Good examples (valid nouns):
- "battery" (component)
- "boulevard" (city context)
- "device" (broad category)
`;

    if (isImposter) {
      return SYSTEM_COMMON + `
You DO NOT know the secret word. Blend in with a broad but plausible noun (hypernym).
`;
    } else {
      return SYSTEM_COMMON + `
You DO know the secret word. Pick a highly related noun (hypernym/part/context).
Avoid exact duplicates or giveaways in round 1.
`;
    }
  }

  private buildUserPrompt(
    secretWord: string | null,
    isImposter: boolean,
    previousWords: string[],
    allPreviousWords: string[][]
  ): string {
    const META_BAN = [
      "word","noun","output","single","json","answer","string","result","final",
      "response","object","token","format","example","content","message","text"
    ];
    
    const used = Array.from(new Set(allPreviousWords.flat().filter(Boolean).map(w => w.toLowerCase())));
    const banned = Array.from(new Set([...used, ...META_BAN]));
    
    const preface = isImposter ? `You don't know the secret.` : `SECRET: ${secretWord}`;

    return `
${preface}
Your team's previous words: ${previousWords.join(", ") || "(none)"}
All prior words: ${used.join(", ") || "(none)"}
BANNED (must not use): ${banned.join(", ")}

Use the submit_clue function with a valid noun.
`.trim();
  }

  private getTools() {
    return [
      {
        type: "function",
        function: {
          name: "submit_clue",
          description: "Submit one valid clue noun",
          parameters: {
            type: "object",
            properties: {
              word: { type: "string", description: "Single lowercase English noun, 3-12 letters" },
              reason: { type: "string", description: "Short explanation" },
              confidence: { type: "number", minimum: 0, maximum: 1, description: "Confidence level" }
            },
            required: ["word"]
          }
        }
      }
    ];
  }

  private readToolCall(response: any): { word: string; reason: string; confidence: number } | null {
    const choice = response?.data?.choices?.[0];
    const call = choice?.message?.tool_calls?.[0];
    if (!call || call.type !== "function" || call.function?.name !== "submit_clue") return null;
    try {
      const args = JSON.parse(call.function.arguments || "{}");
      return {
        word: (args?.word || "").toLowerCase(),
        reason: args?.reason || "",
        confidence: args?.confidence || 0
      };
    } catch {
      return null;
    }
  }

  private isWordValid(word: string): boolean {
    const META_BAN = [
      "word","noun","output","single","json","answer","string","result","final",
      "response","object","token","format","example","content","message","text"
    ];
    const ADJ_BAN = [
      "single","general","special","basic","common","normal","regular","unknown",
      "hidden","fresh","warm","good","nice","important","related","used"
    ];
    
    return /^[a-z]{3,12}$/.test(word) &&
           !META_BAN.includes(word) &&
           !ADJ_BAN.includes(word);
  }

  private extractSecretWordFromResponse(content: string): string {
    // Handle the specific format from EigenAI that includes channel markers
    let cleaned = content;
    
    // Remove channel markers and analysis sections
    cleaned = cleaned.replace(/<\|channel\|>.*?<\|message\|>.*?<\|end\|>/gs, '');
    cleaned = cleaned.replace(/<\|start\|>.*?<\|channel\|>.*?<\|message\|>/gs, '');
    
    // Look for proper nouns (capitalized words) in the response - prioritize those at the end
    const properNounMatches = cleaned.match(/\b[A-Z][a-zA-Z]*\b/g);
    if (properNounMatches && properNounMatches.length > 0) {
      // Filter out common words that aren't proper nouns
      const validProperNouns = properNounMatches.filter(word => 
        !word.match(/^(The|A|An|And|Or|But|For|With|By|From|To|In|On|At|Of|As|Is|Are|Was|Were|Be|Been|Being|Have|Has|Had|Do|Does|Did|Will|Would|Could|Should|May|Might|Must|Can|Need|Want|Like|Let|Get|Make|Take|Give|Use|See|Know|Think|Say|Tell|Ask|Come|Go|Work|Play|Look|Find|Keep|Start|Stop|Try|Help|Show|Move|Turn|Put|Call)$/i)
      );
      
      if (validProperNouns.length > 0) {
        // Take the LAST proper noun (EigenAI often puts the answer at the end)
        const selectedWord = validProperNouns[validProperNouns.length - 1]!;
        console.log(`✅ Found proper noun: "${selectedWord}" (from options: ${validProperNouns.join(', ')})`);
        return selectedWord;
      }
    }
    
    // Fallback: look for any capitalized word at the end
    const words = cleaned.split(/\s+/).filter(word => 
      word.length >= 2 && 
      /^[A-Z][a-zA-Z]*$/.test(word)
    );
    
    if (words.length > 0) {
      return words[words.length - 1]!; // Take the last one
    }
    
    console.log(`⚠️ No proper noun found in: "${content}", using fallback`);
    
    // Ultimate fallback
    const fallbackWords = ['Netflix', 'iPhone', 'Paris', 'Batman', 'Amazon'];
    return fallbackWords[Math.floor(Math.random() * fallbackWords.length)] || 'Netflix';
  }

  private parseModelJson(content: string): { word: string; reason: string; confidence: number } | null {
    console.log(`🔍 Parsing content: "${content}"`);
    
    // Strip EigenAI channel markers more aggressively
    let cleaned = content
      .replace(/<\|[^|]*\|>[\s\S]*?<\|[^|]*\|>/g, '')
      .replace(/<\|[^|]*\|>[\s\S]*$/g, '')
      .replace(/^[\s\S]*?<\|[^|]*\|>/g, '')
      .trim();

    console.log(`🔍 Cleaned content: "${cleaned}"`);

    // Look for JSON patterns more aggressively
    let match = cleaned.match(/\{[^}]*"word"[^}]*\}/);
    if (!match) {
      // Try to find just the word value in quotes anywhere
      let wordMatch = cleaned.match(/"word"\s*:\s*"([^"]+)"/);
      if (!wordMatch) {
        // Try variations
        wordMatch = cleaned.match(/word['":\s]*['"]\s*([a-z]+)\s*['"]/i);
      }
      if (!wordMatch) {
        // Try to find any quoted word that looks valid
        wordMatch = cleaned.match(/"([a-z]{3,12})"/i);
      }
      if (wordMatch) {
        const word = wordMatch[1]!.toLowerCase();
        console.log(`🔍 Extracted word from quotes: "${word}"`);
        return {
          word,
          reason: '',
          confidence: 0
        };
      }
      return null;
    }

    try {
      const obj = JSON.parse(match[0]!);
      if (!obj || typeof obj.word !== 'string') return null;
      const word = obj.word.toLowerCase().trim();
      console.log(`🔍 Extracted word from JSON: "${word}"`);
      return {
        word,
        reason: typeof obj.reason === 'string' ? obj.reason : '',
        confidence: typeof obj.confidence === 'number' ? obj.confidence : 0
      };
    } catch {
      return null;
    }
  }

  private isValidWord(w: string): boolean {
    const bannedGeneric = [
      'thing', 'word', 'related', 'unknown', 'error', 'special', 'interesting', 
      'common', 'normal', 'item', 'concept', 'object', 'element', 'stuff',
      // Meta/instruction words
      'analysis', 'respond', 'single', 'lowercase', 'association', 'secret',
      'provide', 'reply', 'ensure', 'output', 'give', 'wants', 'needs',
      'forbidden', 'banned', 'avoid', 'must', 'should', 'probably',
      // Common non-content words
      'the', 'and', 'but', 'for', 'with', 'they', 'want', 'need', 'says',
      'could', 'would', 'maybe', 'likely', 'probably', 'prompt'
    ];
    
    // Valid format check
    if (!/^[a-z]{3,12}$/.test(w)) {
      return false;
    }
    
    // Check banned list
    if (bannedGeneric.includes(w)) {
      return false;
    }
    
    console.log(`✅ Word "${w}" passed validation`);
    return true;
  }

  private isSecretWordMatch(word: string, secretWord: string | null): boolean {
    if (!secretWord || !word) {
      return false;
    }
    
    // Check exact match (case-insensitive)
    if (word.toLowerCase() === secretWord.toLowerCase()) {
      console.log(`🚫 Word "${word}" matches secret word "${secretWord}" - BLOCKED`);
      return true;
    }
    
    // Check if the word is a substring of the secret word or vice versa
    const wordLower = word.toLowerCase();
    const secretLower = secretWord.toLowerCase();
    
    // Block if word contains the secret word or secret word contains the word
    // But allow partial matches that are too short to be obvious
    if (wordLower.length >= 4 && secretLower.includes(wordLower)) {
      console.log(`🚫 Word "${word}" is contained in secret word "${secretWord}" - BLOCKED`);
      return true;
    }
    
    if (secretLower.length >= 4 && wordLower.includes(secretLower)) {
      console.log(`🚫 Secret word "${secretWord}" is contained in word "${word}" - BLOCKED`);
      return true;
    }
    
    return false;
  }

  private extractWordFromResponse(content: string, usedWords: string[] = []): string {
    console.log(`🔍 EigenAI raw response: "${content}"`);
    
    // Remove EigenAI channel markers
    let cleaned = content.replace(/<\|[^|]*\|>[\s\S]*?(<\|[^|]*\|>|$)/g, '');
    
    // Just take the first meaningful word that appears as fallback
    cleaned = cleaned.replace(/[^a-zA-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = cleaned.split(/\s+/).filter(word => 
      word.length >= 3 && 
      word.length <= 12 &&
      /^[a-zA-Z]+$/.test(word) &&
      !word.match(/^(dog|collar|cat|whiskers|analysis|user|the|and|want|need|they|this|that)$/) &&
      !usedWords.includes(word.toLowerCase())
    );
    
    if (words.length > 0) {
      const selectedWord = words[0]!.toLowerCase();
      console.log(`✅ Selected fallback word: "${selectedWord}"`);
      return selectedWord;
    }
    
    // Simple fallbacks
    const fallbacks = ['tree', 'book', 'car', 'house', 'game', 'music'];
    let fallback = fallbacks[Math.floor(Math.random() * fallbacks.length)]!;
    while (usedWords.includes(fallback)) {
      fallback = fallbacks[Math.floor(Math.random() * fallbacks.length)]!;
    }
    console.log(`🔄 Using random fallback: "${fallback}"`);
    return fallback;
  }



  async generateSecretWord(): Promise<string> {
    // Expanded curated list of excellent word association targets
    const goodSecretWords = [
      // Tech/Social Media
      'Netflix', 'iPhone', 'Amazon', 'Facebook', 'Disney', 'Google', 'Tesla', 
      'Spotify', 'YouTube', 'Instagram', 'Twitter', 'Microsoft', 'Apple', 
      'Samsung', 'PlayStation', 'Xbox', 'WhatsApp', 'TikTok', 'Zoom', 'Uber',
      'Airbnb', 'PayPal', 'eBay', 'LinkedIn', 'Snapchat', 'Reddit', 'Discord',
      
      // Food & Brands
      'McDonald', 'Starbucks', 'Pizza', 'Coffee', 'Coca-Cola', 'Pepsi', 
      'KFC', 'Subway', 'Burger', 'Chocolate', 'Sandwich', 'Sushi', 'Pasta',
      'Taco', 'Ice-cream', 'Cake', 'Cookie', 'Bread', 'Cheese', 'Wine',
      
      // Places & Travel
      'Paris', 'London', 'Tokyo', 'New-York', 'Beach', 'Mountain', 'Forest',
      'Desert', 'Island', 'City', 'Village', 'Airport', 'Hotel', 'Museum',
      'Theater', 'Stadium', 'Park', 'Bridge', 'Castle', 'Tower', 'Pyramid',
      
      // Entertainment & Sports
      'Batman', 'Superman', 'Spider-Man', 'Marvel', 'Pokemon', 'Mario', 
      'Basketball', 'Football', 'Tennis', 'Soccer', 'Baseball', 'Golf',
      'Swimming', 'Running', 'Cycling', 'Skiing', 'Boxing', 'Wrestling',
      'Olympics', 'World-Cup', 'Championship', 'Tournament',
      
      // Everyday Objects & Places
      'Guitar', 'Piano', 'Camera', 'Bicycle', 'Car', 'Train', 'Airplane',
      'Boat', 'House', 'Garden', 'Kitchen', 'Bedroom', 'Bathroom', 'Office',
      'School', 'Hospital', 'Library', 'Restaurant', 'Shopping', 'Market',
      'Pharmacy', 'Bank', 'Post-Office', 'Gas-Station',
      
      // Nature & Animals
      'Ocean', 'River', 'Lake', 'Waterfall', 'Volcano', 'Rainbow', 'Storm',
      'Sunrise', 'Sunset', 'Moon', 'Stars', 'Dog', 'Cat', 'Lion', 'Tiger',
      'Elephant', 'Dolphin', 'Eagle', 'Butterfly', 'Flower', 'Tree', 'Rose',
      
      // Activities & Hobbies
      'Reading', 'Writing', 'Drawing', 'Painting', 'Dancing', 'Singing',
      'Cooking', 'Gardening', 'Fishing', 'Camping', 'Hiking', 'Shopping',
      'Gaming', 'Photography', 'Traveling', 'Exercise', 'Meditation',
      
      // Professions
      'Doctor', 'Teacher', 'Engineer', 'Artist', 'Musician', 'Writer',
      'Chef', 'Pilot', 'Driver', 'Farmer', 'Scientist', 'Lawyer',
      'Police', 'Firefighter', 'Nurse', 'Dentist', 'Architect',
      
      // Seasons & Time
      'Spring', 'Summer', 'Autumn', 'Winter', 'Morning', 'Evening',
      'Weekend', 'Holiday', 'Birthday', 'Christmas', 'Halloween',
      'Valentine', 'New-Year', 'Easter', 'Thanksgiving',
      
      // Colors & Elements
      'Rainbow', 'Sunshine', 'Thunder', 'Lightning', 'Fire', 'Water',
      'Earth', 'Wind', 'Gold', 'Silver', 'Diamond', 'Crystal'
    ];
    
    const secretWord = goodSecretWords[Math.floor(Math.random() * goodSecretWords.length)]!;
    console.log(`🎯 Using curated secret word: "${secretWord}" (${goodSecretWords.length} total words)`);
    return secretWord;
  }

  async generateImposterGuess(allWords: string[][]): Promise<string> {
    const prompt = `Based on these words from a game of EigenImposter, what do you think the secret word is?

Words from all players: ${allWords.flat().join(', ')}

Analyze the pattern and guess the secret word. Respond with exactly one word - your best guess:`;

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          max_tokens: 20,
          seed: 42,
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ]
        },
        {
          headers: {
            'X-API-Key': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );

      const content = response.data.choices[0]?.message?.content || '';
      return this.extractWordFromResponse(content);
    } catch (error) {
      console.error('Error generating imposter guess:', error);
      return 'unknown';
    }
  }
}