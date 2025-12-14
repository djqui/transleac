/**
 * EAC Translation Chat Module
 * Complete chat functionality with message history, translation, and API integration
 * Based on Transportation System Demo Chat
 */

(function() {
  class ChatModule {
    constructor() {
      this.isOpen = false;
      this.messages = [];
      this.isSending = false;
      this.apiError = '';
      this.currentLanguage = 'en';
      this.showOriginalMap = {}; // Track which messages show original text
      this.liveTranslations = {}; // Track live translations
      this.apiBaseUrl = 'http://localhost:8000';
      this.modalElement = null;
      this.buttonElement = null;
      this.init();
    }

    /**
     * Initialize the chat module
     */
    init() {
      // Create HTML elements
      this.createChatElements();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Watch for language changes
      this.watchLanguageChanges();
    }

    /**
     * Create chat button and modal HTML
     */
    createChatElements() {
      // Create chat button
      this.buttonElement = document.createElement('button');
      this.buttonElement.className = 'chat-button';
      this.buttonElement.title = 'Send Message';
      this.buttonElement.innerHTML = '<i class="fa-solid fa-comments"></i>';
      this.buttonElement.addEventListener('click', () => this.toggleChat());
      document.body.appendChild(this.buttonElement);

      // Create chat modal
      this.modalElement = document.createElement('div');
      this.modalElement.className = 'chat-modal';
      this.modalElement.style.display = 'none';
      this.modalElement.style.position = 'fixed';
      this.modalElement.style.zIndex = '99999';
      this.modalElement.style.bottom = '90px';
      this.modalElement.style.right = '20px';
      this.modalElement.innerHTML = `
        <div class="chat-header-top">
          <div class="chat-header-label">languages</div>
        </div>
        
        <div class="chat-header">
          <div class="chat-header-content">
            <h3>Send Message</h3>
            <p class="chat-description">Type a message to translate it across languages</p>
          </div>
          <button class="close-button" type="button">
            <i class="fa-solid fa-times"></i>
          </button>
        </div>

        <div class="chat-content">
          <div class="messages-container">
            <p class="no-messages">No messages yet.</p>
          </div>
        </div>

        <div class="chat-footer">
          <div class="error-section" style="display: none;">
            <div class="error-message">
              <i class="fa-solid fa-exclamation-triangle"></i>
              <span class="error-text"></span>
            </div>
          </div>

          <div class="input-wrapper">
            <textarea
              id="message-input"
              placeholder="Type your message here..."
              rows="3"
            ></textarea>
            <div class="button-group">
              <button class="clear-btn" type="button" title="Clear text">
                <i class="fa-solid fa-xmark"></i>
              </button>
              <button class="send-btn" type="button" title="Send">
                <i class="fa-solid fa-paper-plane"></i>
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(this.modalElement);
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
      // Close button
      const closeBtn = this.modalElement.querySelector('.close-button');
      closeBtn.addEventListener('click', () => this.toggleChat());

      // Send button
      const sendBtn = this.modalElement.querySelector('.send-btn');
      sendBtn.addEventListener('click', () => this.handleSendMessage());

      // Clear button
      const clearBtn = this.modalElement.querySelector('.clear-btn');
      clearBtn.addEventListener('click', () => this.clearInput());

      // Textarea
      const textarea = this.modalElement.querySelector('#message-input');
      textarea.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.handleSendMessage();
        }
      });

      // Update button state on input change
      textarea.addEventListener('input', () => this.updateSendButton());
      textarea.addEventListener('change', () => this.updateSendButton());
    }

    /**
     * Watch for language changes from the page's language dropdown
     */
    watchLanguageChanges() {
      const dropdown = document.getElementById('language-dropdown');
      if (dropdown) {
        // Initial load
        this.currentLanguage = dropdown.value || 'en';
        this.fetchMessages();

        // Listen for changes
        dropdown.addEventListener('change', (e) => {
          this.currentLanguage = e.target.value;
          this.liveTranslations = {}; // Clear live translations on language change
          
          // Translate existing messages to new language
          this.translateMessagesToLanguage(this.currentLanguage);
          
          this.fetchMessages();
        });
      } else {
        // Fallback: fetch messages with default language
        this.fetchMessages();
      }
    }

    /**
     * Translate existing messages to a new language
     */
    async translateMessagesToLanguage(targetLang) {
      if (targetLang === 'en') {
        // No need to translate to English, clear translations
        this.messages = this.messages.map(msg => ({
          ...msg,
          translation: null
        }));
        this.renderMessages();
        return;
      }

      // For each message that doesn't have a translation, request it from API
      for (const msg of this.messages) {
        if (!msg.translation && msg.original) {
          try {
            const backendLang = this.mapLanguageCode(targetLang);
            const response = await fetch(`${this.apiBaseUrl}/send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: msg.original,
                target_lang: backendLang
              })
            });

            if (response.ok) {
              const result = await response.json();
              if (result && result.message && result.message.translation) {
                msg.translation = result.message.translation;
              }
            }
          } catch (error) {
            console.warn('Failed to translate message:', error);
            // Continue with other messages even if one fails
          }
        }
      }

      this.renderMessages();
    }

    /**
     * Toggle chat modal visibility
     */
    toggleChat() {
      this.isOpen = !this.isOpen;
      this.modalElement.style.display = this.isOpen ? 'block' : 'none';
      this.modalElement.style.visibility = this.isOpen ? 'visible' : 'hidden';
      this.modalElement.style.opacity = this.isOpen ? '1' : '0';
      this.modalElement.style.zIndex = '99999';
      this.modalElement.style.position = 'fixed';
      this.modalElement.style.bottom = '90px';
      this.modalElement.style.right = '20px';
      
      if (this.isOpen) {
        this.buttonElement.classList.add('open');
        // Focus on textarea when opened
        setTimeout(() => {
          const textarea = this.modalElement.querySelector('#message-input');
          textarea.focus();
          this.updateSendButton(); // Ensure button state is correct
        }, 100);
      } else {
        this.buttonElement.classList.remove('open');
      }
    }

    /**
     * Fetch messages from API
     */
    async fetchMessages() {
      try {
        const backendLang = this.mapLanguageCode(this.currentLanguage);
        const response = await fetch(`${this.apiBaseUrl}/messages?lang=${backendLang}`);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const fetchedMessages = Array.isArray(data) ? data : (data.messages || []);
        
        // Enhance messages with translations
        this.messages = fetchedMessages.map(msg => {
          const liveTranslation = this.liveTranslations[msg.id];
          return {
            ...msg,
            translation: msg.translation && msg.translation !== msg.original 
              ? msg.translation 
              : liveTranslation || msg.original
          };
        });

        this.renderMessages();
      } catch (error) {
        console.error('Fetch messages error:', error);
        this.showError(`Failed to load messages: ${error.message}`);
      }
    }

    /**
     * Map frontend language codes to backend codes
     */
    mapLanguageCode(frontendLang) {
      const mapping = {
        'tl': 'fil',
        'en': 'en',
        'ceb': 'ceb',
        'ilo': 'ilo',
        'pag': 'pag',
        'zh': 'zh',
        'ja': 'ja',
        'ko': 'ko'
      };
      return mapping[frontendLang] || 'en';
    }

    /**
     * Handle sending a message
     */
    async handleSendMessage() {
      const textarea = this.modalElement.querySelector('#message-input');
      const message = textarea.value.trim();
      
      if (!message) return;

      // Create optimistic message
      const optimisticMsg = {
        id: Date.now().toString(),
        original: message,
        translation: null,
        timestamp: new Date().toISOString(),
        pending: true
      };

      this.messages.push(optimisticMsg);
      this.clearError();
      this.isSending = true;
      this.updateSendButton();
      this.renderMessages();

      try {
        const backendLang = this.mapLanguageCode(this.currentLanguage);
        const response = await fetch(`${this.apiBaseUrl}/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: message,
            target_lang: backendLang
          })
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();
        
        if (result && result.message) {
          const messageId = result.message.id;
          const liveTranslation = result.message.translation;
          
          // Store live translation
          this.liveTranslations[messageId] = liveTranslation;
          
          // Update optimistic message
          this.messages = this.messages.map(msg =>
            msg.id === optimisticMsg.id
              ? {
                  ...msg,
                  id: messageId,
                  translation: liveTranslation,
                  pending: false
                }
              : msg
          );

          // Fetch fresh messages
          setTimeout(() => this.fetchMessages(), 100);
        }

        textarea.value = '';
        setTimeout(() => this.fetchMessages(), 800);
      } catch (error) {
        console.error('Send message error:', error);
        this.showError(`Failed to send message: ${error.message}`);
        this.messages = this.messages.filter(msg => msg.id !== optimisticMsg.id);
      } finally {
        this.isSending = false;
        this.updateSendButton();
        this.renderMessages();
      }
    }

    /**
     * Clear input textarea
     */
    clearInput() {
      const textarea = this.modalElement.querySelector('#message-input');
      textarea.value = '';
      textarea.focus();
    }

    /**
     * Delete a message
     */
    async deleteMessage(id) {
      const previousMessages = this.messages;
      this.messages = this.messages.filter(msg => msg.id !== id);
      this.renderMessages();

      try {
        const response = await fetch(`${this.apiBaseUrl}/messages/${id}`, {
          method: 'DELETE'
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        delete this.showOriginalMap[id];
        this.clearError();
      } catch (error) {
        console.error('Delete message error:', error);
        this.showError(`Failed to delete message: ${error.message}`);
        this.messages = previousMessages;
        this.renderMessages();
      }
    }

    /**
     * Toggle showing original or translated text
     */
    toggleShowOriginal(id) {
      this.showOriginalMap[id] = !this.showOriginalMap[id];
      this.renderMessages();
    }

    /**
     * Copy text to clipboard
     */
    copyToClipboard(text) {
      navigator.clipboard.writeText(text).then(() => {
        // Optional: show a toast notification
        console.log('Copied to clipboard');
      });
    }

    /**
     * Format timestamp to PHT (Philippine time)
     */
    formatPHT(isoString) {
      if (!isoString) return '';
      const date = new Date(isoString);
      // Add 8 hours for Philippine time
      const phtDate = new Date(date.getTime() + 8 * 60 * 60 * 1000);
      return phtDate.toLocaleTimeString();
    }

    /**
     * Show error message
     */
    showError(message) {
      const errorSection = this.modalElement.querySelector('.error-section');
      const errorText = errorSection.querySelector('.error-text');
      errorText.textContent = message;
      errorSection.style.display = 'block';
    }

    /**
     * Clear error message
     */
    clearError() {
      const errorSection = this.modalElement.querySelector('.error-section');
      errorSection.style.display = 'none';
    }

    /**
     * Update send button state
     */
    updateSendButton() {
      const sendBtn = this.modalElement.querySelector('.send-btn');
      if (!sendBtn) return; // Safety check
      
      const textarea = this.modalElement.querySelector('#message-input');
      if (!textarea) return; // Safety check
      
      const hasText = textarea.value.trim().length > 0;
      sendBtn.disabled = this.isSending || !hasText;
    }

    /**
     * Render messages to the DOM
     */
    renderMessages() {
      const container = this.modalElement.querySelector('.messages-container');
      
      if (this.messages.length === 0) {
        container.innerHTML = '<p class="no-messages">No messages yet.</p>';
        return;
      }

      // Clear container and rebuild
      container.innerHTML = '';
      
      this.messages.forEach(msg => {
        const showOriginal = this.showOriginalMap[msg.id] || false;
        const liveTranslation = this.liveTranslations[msg.id];
        const bestTranslation = msg.translation && msg.translation !== msg.original
          ? msg.translation
          : liveTranslation || msg.original;
        
        // Determine what text to display
        let displayText = showOriginal ? msg.original : bestTranslation;
        
        // If not English and message hasn't been translated yet, show original with indicator
        if (this.currentLanguage !== 'en' && !msg.translation && !liveTranslation) {
          displayText = msg.original;
        }

        // Create message element
        const messageBox = document.createElement('div');
        messageBox.className = `message-box ${msg.pending ? 'pending' : 'saved'}`;
        
        // Create message text
        const msgText = document.createElement('p');
        msgText.textContent = displayText;
        messageBox.appendChild(msgText);

        // Create message footer
        const footer = document.createElement('div');
        footer.className = 'message-footer';
        
        const timestamp = document.createElement('span');
        let timeStr = this.formatPHT(msg.timestamp);
        if (msg.pending) timeStr += ' (sending...)';
        if (liveTranslation && !msg.translation) timeStr += ' (live translation)';
        if (this.currentLanguage !== 'en' && !msg.translation && !liveTranslation) timeStr += ' (awaiting translation)';
        timestamp.textContent = timeStr;
        footer.appendChild(timestamp);

        // Create message actions
        const actions = document.createElement('div');
        actions.className = 'message-actions';
        
        const showBtn = document.createElement('button');
        showBtn.className = 'show-btn';
        showBtn.type = 'button';
        showBtn.textContent = showOriginal ? 'Show Translated' : 'Show Original';
        showBtn.addEventListener('click', () => {
          this.toggleShowOriginal(msg.id);
        });
        actions.appendChild(showBtn);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.type = 'button';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => {
          this.deleteMessage(msg.id);
        });
        actions.appendChild(deleteBtn);

        footer.appendChild(actions);
        messageBox.appendChild(footer);
        
        container.appendChild(messageBox);
      });

      // Auto-scroll to bottom
      container.scrollTop = container.scrollHeight;
    }

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
      if (!text) return '';
      const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      };
      return String(text).replace(/[&<>"']/g, char => map[char]);
    }
  }

  /**
   * Initialize chat module when DOM is ready
   */
  function initializeChat() {
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        // Give jQuery time to load if it's loading asynchronously
        setTimeout(() => {
          window.eacChat = new ChatModule();
        }, 100);
      });
    } else {
      // DOM is already loaded, wait a moment for jQuery to be available
      setTimeout(() => {
        window.eacChat = new ChatModule();
      }, 100);
    }
  }

  // Start initialization
  initializeChat();
})();
