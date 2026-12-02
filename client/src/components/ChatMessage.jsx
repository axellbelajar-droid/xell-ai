import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sparkles, Copy, Check, RotateCcw, Pencil, Download } from 'lucide-react';

function CodeBlock({ inline, className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const codeText = String(children).replace(/\n$/, '');
  if (inline) return <code className="inline-code" {...props}>{children}</code>;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="code-block-wrapper">
      <div className="code-block-header">
        <span>{match ? match[1] : 'kode'}</span>
        <button type="button" className="copy-code-btn" onClick={handleCopyCode}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>
      <pre><code className={className} {...props}>{codeText}</code></pre>
    </div>
  );
}

export default function ChatMessage({
  message, isStreaming, isLastAssistant, isBusy, onRegenerate, onEdit,
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  if (isUser) {
    return (
      <div className="message-row user">
        <div className="message-inner user-inner">
          <div className="user-bubble-wrap">
            {message.image?.previewUrl && (
              <img src={message.image.previewUrl} alt="Lampiran pengguna" className="user-msg-image" />
            )}
            {message.image && !message.image.previewUrl && (
              <div className="user-doc-chip">📎 {message.image.name || 'Dokumen'}</div>
            )}
            {message.content && <div className="user-bubble">{message.content}</div>}
            {!isBusy && onEdit && (
              <button type="button" className="user-edit-btn" onClick={onEdit} title="Edit pesan">
                <Pencil size={12} /><span>Edit</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="message-row assistant">
      <div className="message-inner">
        <div className="avatar assistant-avatar" aria-hidden="true"><Sparkles size={16} /></div>
        <div className="message-content-wrap">
          {message.generatedImage && (
            <div className="generated-image-card">
              <img src={message.generatedImage} alt={message.imagePrompt || 'Gambar AI'} className="generated-image" />
              <div className="generated-image-footer">
                <span className="generated-provider">{message.imageProvider || 'AI Image'}</span>
                <a href={message.generatedImage} download={`xell-ai-${Date.now()}.jpg`} className="download-img-btn">
                  <Download size={14} /><span>Unduh</span>
                </a>
              </div>
            </div>
          )}

          {message.content && (
            <div className={`markdown-body ${isStreaming ? 'streaming-cursor' : ''}`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code: CodeBlock,
                  table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
                  a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}

          {!isStreaming && (message.content || message.generatedImage) && (
            <div className="message-actions">
              {message.content && (
                <button type="button" className="msg-action-btn" onClick={handleCopyMessage}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Disalin' : 'Salin'}</span>
                </button>
              )}
              {isLastAssistant && !isBusy && onRegenerate && (
                <button type="button" className="msg-action-btn" onClick={onRegenerate}>
                  <RotateCcw size={14} /><span>Buat ulang</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
