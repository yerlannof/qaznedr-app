'use client';

import { useState } from 'react';
import { Share2, Copy, Check, MessageCircle, Send, Link2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

interface SocialShareProps {
  url: string;
  title: string;
  description?: string;
}

export default function SocialShare({
  url,
  title,
  description,
}: SocialShareProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${url}` : url;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedDescription = encodeURIComponent(description || '');

  const shareLinks = [
    {
      name: 'WhatsApp',
      icon: MessageCircle,
      url: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
      color: 'hover:bg-brand-hair',
    },
    {
      name: 'Telegram',
      icon: Send,
      url: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
      color: 'hover:bg-brand-hair',
    },
    {
      name: 'Twitter',
      icon: MessageCircle,
      url: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
      color: 'hover:bg-brand-hair',
    },
    {
      name: 'LinkedIn',
      icon: Link2,
      url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      color: 'hover:bg-brand-hair',
    },
  ];

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {}
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: description,
          url: shareUrl,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
        }
      }
    } else {
      setIsOpen(!isOpen);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleNativeShare}
        className="flex items-center gap-2 px-4 py-2 bg-brand-hair text-brand-ink rounded-lg hover:bg-brand-hair transition-colors"
      >
        <Share2 className="w-4 h-4" />
        <span className="text-sm font-medium">Поделиться</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="absolute right-0 mt-2 w-64 bg-brand-surface rounded-lg shadow-lg border border-brand-hair z-50">
            <div className="p-4">
              <h3 className="text-sm font-semibold text-brand-ink mb-3">
                Поделиться объявлением
              </h3>

              <div className="space-y-2">
                {shareLinks.map((link) => (
                  <a
                    key={link.name}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${link.color}`}
                  >
                    <link.icon className="w-4 h-4 text-brand-muted" />
                    <span className="text-sm text-brand-ink">{link.name}</span>
                  </a>
                ))}

                <button
                  onClick={copyToClipboard}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-brand-hair transition-colors"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-brand-accent" />
                  ) : (
                    <Copy className="w-4 h-4 text-brand-muted" />
                  )}
                  <span className="text-sm text-brand-ink">
                    {copied ? 'Скопировано!' : 'Копировать ссылку'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {isOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
      )}
    </div>
  );
}
