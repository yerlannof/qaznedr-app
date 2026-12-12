'use client';

import { useState } from 'react';
import Navigation from '@/components/layouts/Navigation';
import MessagingSystem from '@/components/features/MessagingSystem';
import Footer from '@/components/layouts/Footer';
import { MessageSquare, Users, TrendingUp, Clock, X, User } from 'lucide-react';

interface MessageStats {
  totalConversations: number;
  unreadMessages: number;
  todayMessages: number;
  activeConversations: number;
}

export default function MessagesPage() {
  const [showMessaging, setShowMessaging] = useState(false);

  const stats: MessageStats = {
    totalConversations: 12,
    unreadMessages: 3,
    todayMessages: 8,
    activeConversations: 5,
  };

  const statCards = [
    {
      title: 'Всего диалогов',
      value: stats.totalConversations,
      icon: MessageSquare,
    },
    {
      title: 'Непрочитанные',
      value: stats.unreadMessages,
      icon: Users,
    },
    {
      title: 'Сегодня',
      value: stats.todayMessages,
      icon: TrendingUp,
    },
    {
      title: 'Активные',
      value: stats.activeConversations,
      icon: Clock,
    },
  ];

  const conversations = [
    {
      id: '1',
      title: 'Месторождение Кашаган',
      lastMessage: 'Здравствуйте, интересует ваше объявление...',
      time: '2 мин назад',
      unread: true,
    },
    {
      id: '2',
      title: 'Лицензия на золото в Карагандинской области',
      lastMessage: 'Спасибо за информацию, рассмотрим ваше предложение',
      time: '1 час назад',
      unread: false,
    },
    {
      id: '3',
      title: 'Медное месторождение',
      lastMessage: 'Когда можно провести осмотр участка?',
      time: '3 часа назад',
      unread: true,
    },
  ];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navigation />

      <div className="pt-20">
        {/* Header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-brand-ink">
              Сообщения
            </h1>
            <button
              onClick={() => setShowMessaging(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg font-medium hover:opacity-90 transition-colors text-sm"
            >
              <MessageSquare className="w-4 h-4" />
              Открыть чат
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {statCards.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div
                  key={index}
                  className="border border-brand-hair rounded-xl bg-brand-surface p-6"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="w-4 h-4 text-brand-muted" />
                    <span className="text-xs font-medium uppercase tracking-wider text-brand-muted">
                      {stat.title}
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-brand-ink">
                    {stat.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Conversations */}
          <div className="border border-brand-hair rounded-xl bg-brand-surface p-6">
            <h2 className="text-sm font-semibold text-brand-ink mb-4">
              Последние диалоги
            </h2>

            <div className="space-y-2">
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`flex items-start gap-3 p-4 rounded-lg cursor-pointer transition-colors hover:bg-brand-bg ${
                    conversation.unread
                      ? 'border-l-2 border-brand-focus pl-3'
                      : ''
                  }`}
                  onClick={() => setShowMessaging(true)}
                >
                  <div className="w-9 h-9 bg-brand-hair rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-brand-muted" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3
                        className={`text-sm truncate ${
                          conversation.unread
                            ? 'font-semibold text-brand-ink'
                            : 'font-medium text-brand-ink'
                        }`}
                      >
                        {conversation.title}
                      </h3>
                      <span className="text-xs text-brand-muted ml-2 flex-shrink-0">
                        {conversation.time}
                      </span>
                    </div>
                    <p
                      className={`text-xs truncate ${
                        conversation.unread
                          ? 'text-brand-ink font-medium'
                          : 'text-brand-muted'
                      }`}
                    >
                      {conversation.lastMessage}
                    </p>
                  </div>
                  {conversation.unread && (
                    <div className="w-2 h-2 bg-brand-pill rounded-full flex-shrink-0 mt-1.5" />
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-brand-hair text-center">
              <button
                onClick={() => setShowMessaging(true)}
                className="text-xs text-brand-accent hover:underline font-medium"
              >
                Показать все диалоги
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MessagingSystem Modal */}
      {showMessaging && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowMessaging(false)}
          />
          <div className="absolute right-0 top-0 h-full w-full max-w-4xl bg-brand-surface shadow-elevated">
            <div className="flex items-center justify-between p-4 border-b border-brand-hair">
              <h2 className="text-base font-semibold text-brand-ink">
                Сообщения
              </h2>
              <button
                onClick={() => setShowMessaging(false)}
                className="p-2 hover:bg-brand-hair rounded-lg transition-colors"
              >
                <X className="w-4 h-4 text-brand-muted" />
              </button>
            </div>
            <MessagingSystem />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
