import React from 'react';
import { Sparkles } from 'lucide-react';

export default function TypingIndicator() {
  return (
    <div className="message-row assistant">
      <div className="message-inner">
        <div className="avatar assistant-avatar" aria-hidden="true">
          <Sparkles size={16} />
        </div>
        <div className="message-content-wrap">
          <div className="typing-indicator" role="status" aria-live="polite">
            <span className="typing-dots">
              <span />
              <span />
              <span />
            </span>
            <span className="typing-text">Xell AI sedang berpikir...</span>
          </div>
        </div>
      </div>
    </div>
  );
}
