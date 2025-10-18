import axios from 'axios';

export class WordService {
  private wordCache: Map<string, string[]> = new Map();
  private wordListUrl: string;
  private recentlyUsedWords: Set<string> = new Set();
  private readonly maxRecentWords = 20; // Track last 20 words to avoid repetition

  constructor() {
    this.wordListUrl = process.env.WORD_LIST_URL || 'https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt';
  }

  async getRandomWord(difficulty: 'easy' | 'medium' | 'hard' = 'medium'): Promise<string> {
    const words = await this.getWordList(difficulty);
    if (words.length === 0) {
      return this.selectWordWithVariation(this.getCuratedWords(difficulty));
    }

    // Try to get a curated word first for better gameplay
    const curatedWords = this.getCuratedWords(difficulty);
    const availableCuratedWords = curatedWords.filter(word => !this.recentlyUsedWords.has(word));
    
    if (availableCuratedWords.length > 0) {
      return this.selectWordWithVariation(availableCuratedWords);
    }
    
    // Fallback to external word list with filtering
    const availableWords = words.filter(word => 
      !this.recentlyUsedWords.has(word) && this.isAssociatable(word)
    );
    
    if (availableWords.length > 0) {
      return this.selectWordWithVariation(availableWords);
    }
    
    // Final fallback - reset recent words and try again
    this.recentlyUsedWords.clear();
    return this.selectWordWithVariation(curatedWords);
  }

  private async getWordList(difficulty: string): Promise<string[]> {
    const cacheKey = `words_${difficulty}`;
    
    if (this.wordCache.has(cacheKey)) {
      return this.wordCache.get(cacheKey) || [];
    }

    try {
      const response = await axios.get(this.wordListUrl, { 
        timeout: 10000,
        maxContentLength: 10 * 1024 * 1024 // 10MB limit
      });
      const allWords = response.data
        .split('\n')
        .map((word: string) => word.trim().toLowerCase())
        .filter((word: string) => this.isValidGameWord(word, difficulty));

      this.wordCache.set(cacheKey, allWords);
      return allWords;
    } catch (error) {
      console.error('Error fetching word list, using fallback words:', error instanceof Error ? error.message : error);
      return this.getFallbackWords(difficulty);
    }
  }

  private isValidGameWord(word: string, difficulty: string): boolean {
    if (!word || !/^[a-z]+$/.test(word)) {
      return false;
    }

    const minLength = parseInt(process.env.MIN_WORD_LENGTH || '4');
    const maxLength = parseInt(process.env.MAX_WORD_LENGTH || '10');

    if (word.length < minLength || word.length > maxLength) {
      return false;
    }

    // Filter based on difficulty
    switch (difficulty) {
      case 'easy':
        return word.length <= 6 && this.isCommonWord(word);
      case 'medium':
        return word.length >= 4 && word.length <= 8;
      case 'hard':
        return word.length >= 6 && word.length <= 12;
      default:
        return true;
    }
  }

  private isCommonWord(word: string): boolean {
    // List of common, easily recognizable words for easy difficulty
    const commonWords = [
      'apple', 'house', 'water', 'bread', 'music', 'dance', 'phone', 'car',
      'book', 'tree', 'cat', 'dog', 'sun', 'moon', 'fire', 'ice',
      'table', 'chair', 'door', 'window', 'beach', 'mountain', 'river', 'ocean',
      'flower', 'garden', 'school', 'work', 'family', 'friend', 'love', 'peace',
      'happy', 'sad', 'angry', 'tired', 'hungry', 'cold', 'hot', 'big',
      'small', 'fast', 'slow', 'old', 'new', 'good', 'bad', 'nice'
    ];

    return commonWords.includes(word);
  }

  private getCuratedWords(difficulty: string): string[] {
    // Carefully curated words that enable rich associations and good gameplay
    const easyWords = [
      // Animals
      'cat', 'dog', 'fish', 'bird', 'cow', 'pig', 'horse', 'sheep', 'duck', 'frog',
      // Nature
      'tree', 'flower', 'grass', 'rock', 'river', 'lake', 'forest', 'mountain', 'beach', 'ocean',
      // Food
      'apple', 'bread', 'cake', 'milk', 'water', 'coffee', 'pizza', 'cheese', 'fruit', 'meat',
      // Home
      'house', 'door', 'window', 'table', 'chair', 'bed', 'kitchen', 'garden', 'roof', 'wall',
      // Transport
      'car', 'train', 'boat', 'plane', 'bike', 'bus', 'truck', 'ship', 'wheel', 'road',
      // Weather
      'sun', 'moon', 'rain', 'snow', 'wind', 'cloud', 'storm', 'ice', 'fire', 'light',
      // Body
      'hand', 'foot', 'head', 'eye', 'nose', 'mouth', 'hair', 'skin', 'heart', 'bone',
      // Actions
      'run', 'walk', 'jump', 'sing', 'dance', 'play', 'work', 'sleep', 'eat', 'drink'
    ];

    const mediumWords = [
      // Technology
      'computer', 'phone', 'camera', 'television', 'internet', 'robot', 'software', 'website', 'email', 'battery',
      // Places
      'school', 'hospital', 'library', 'museum', 'theater', 'stadium', 'airport', 'station', 'factory', 'office',
      // Entertainment
      'movie', 'music', 'book', 'game', 'sport', 'concert', 'festival', 'party', 'vacation', 'hobby',
      // Science
      'planet', 'galaxy', 'element', 'molecule', 'energy', 'gravity', 'magnet', 'laser', 'telescope', 'microscope',
      // Instruments
      'guitar', 'piano', 'violin', 'drums', 'trumpet', 'flute', 'organ', 'harp', 'saxophone', 'microphone',
      // Emotions
      'happiness', 'sadness', 'anger', 'fear', 'love', 'hope', 'pride', 'shame', 'joy', 'peace',
      // Activities
      'cooking', 'reading', 'writing', 'painting', 'swimming', 'climbing', 'fishing', 'hunting', 'shopping', 'traveling'
    ];

    const hardWords = [
      // Abstract Concepts
      'democracy', 'philosophy', 'psychology', 'sociology', 'anthropology', 'archaeology', 'mythology', 'theology', 'ideology', 'methodology',
      // Complex Objects
      'architecture', 'infrastructure', 'semiconductor', 'cryptocurrency', 'biotechnology', 'nanotechnology', 'pharmaceutical', 'telecommunication', 'transportation', 'refrigeration',
      // Academic Fields
      'mathematics', 'engineering', 'literature', 'journalism', 'entrepreneurship', 'astrophysics', 'biochemistry', 'neuroscience', 'linguistics', 'economics',
      // Professional Terms
      'negotiation', 'collaboration', 'communication', 'organization', 'administration', 'coordination', 'consultation', 'presentation', 'documentation', 'implementation'
    ];

    switch (difficulty) {
      case 'easy': return easyWords;
      case 'medium': return mediumWords;
      case 'hard': return hardWords;
      default: return mediumWords;
    }
  }

  private selectWordWithVariation(words: string[]): string {
    // Filter out recently used words
    const availableWords = words.filter(word => !this.recentlyUsedWords.has(word));
    
    // If all words have been used recently, clear the cache and use all words
    const wordsToUse = availableWords.length > 0 ? availableWords : words;
    
    const randomIndex = Math.floor(Math.random() * wordsToUse.length);
    const selectedWord = wordsToUse[randomIndex] || 'computer';
    
    // Track the selected word
    this.recentlyUsedWords.add(selectedWord);
    
    // Maintain the size of recently used words
    if (this.recentlyUsedWords.size > this.maxRecentWords) {
      // Remove the oldest entry (approximate - Set doesn't guarantee order in old JS)
      const wordsArray = Array.from(this.recentlyUsedWords);
      this.recentlyUsedWords.delete(wordsArray[0]!);
    }
    
    return selectedWord;
  }
  
  private isAssociatable(word: string): boolean {
    // Filter out words that are too obscure or technical for good associations
    const obscurePatterns = [
      /^[a-z]{1,3}$/, // Too short (except common ones)
      /^[a-z]{15,}$/, // Too long
      /[xqz]{2,}/, // Multiple uncommon letters
      /^(aa|bb|cc|dd|ee|ff|gg|hh|ii|jj|kk|ll|mm|nn|oo|pp|qq|rr|ss|tt|uu|vv|ww|xx|yy|zz)/, // Repetitive starts
      /(ism|ness|tion|sion)$/, // Abstract suffixes that are hard to associate with
      /^(anti|pre|post|proto|pseudo|quasi)/, // Technical prefixes
    ];
    
    return !obscurePatterns.some(pattern => pattern.test(word));
  }
  
  // Method to get fallback words (keeping for compatibility)
  private getFallbackWords(difficulty: string): string[] {
    return this.getCuratedWords(difficulty);
  }
  
  private getFallbackWord(difficulty: string): string {
    return this.selectWordWithVariation(this.getCuratedWords(difficulty));
  }

  // Validate if a word could reasonably be related to another word
  // This is a simple implementation - could be enhanced with NLP
  validateWordRelation(word1: string, word2: string): boolean {
    // Basic validation - both words should be alphabetic
    if (!/^[a-zA-Z]+$/.test(word1) || !/^[a-zA-Z]+$/.test(word2)) {
      return false;
    }

    // Check if words are exactly the same (too obvious)
    if (word1.toLowerCase() === word2.toLowerCase()) {
      return false;
    }

    // Check for obvious substring matches (might be too revealing)
    const w1 = word1.toLowerCase();
    const w2 = word2.toLowerCase();
    
    if (w1.includes(w2) || w2.includes(w1)) {
      return w1.length <= 4 || w2.length <= 4; // Allow for short words
    }

    return true;
  }
}