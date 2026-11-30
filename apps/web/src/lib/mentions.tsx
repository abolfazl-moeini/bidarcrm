import React from 'react';

/** Matches EspoCRM server-side mention tokens (@userName, latin per NoteMentionHookProcessor). */
export const MENTION_PATTERN = /(@[\w@.-]+)/g;
const SINGLE_MENTION = /^@[\w@.-]+$/;

export function extractMentions(post: string): string[] {
  const found = post.match(MENTION_PATTERN) || [];
  return [...new Set(found)];
}

export function renderPostWithMentions(post: string): React.ReactNode[] {
  // NOTE: MENTION_PATTERN is global (stateful lastIndex); test single parts with SINGLE_MENTION.
  return post.split(MENTION_PATTERN).map((part, index) =>
    SINGLE_MENTION.test(part) ? (
      <span key={index} className="mention-highlight rounded bg-emerald-100 px-1 font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" dir="ltr">
        {part}
      </span>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    ),
  );
}
