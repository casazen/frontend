export const guideFields = ['arrival', 'checkInHours', 'house', 'departure', 'checkOutHours', 'parking', 'contacts', 'localTips', 'access', 'wifi'] as const;

export const autoReplyTopics = ['checkIn', 'checkOut', 'parking', 'wifi'] as const;
export type AutoReplyTopic = typeof autoReplyTopics[number];
export type GuideAutoReplies = Record<AutoReplyTopic | 'enabled', boolean>;

export type HouseGuide = Partial<Record<typeof guideFields[number], string | null>> & {
  autoReplies?: GuideAutoReplies | null;
  content?: GuideContent | null;
  editVersion?: string | null;
};

export interface GuideSection {
  id: string;
  title: string;
  text: string | null;
}

export interface GuideMedia {
  id: string;
  section: string;
  name: string;
  contentType: string;
}

export interface GuideContent {
  sections: GuideSection[];
  media: GuideMedia[];
}
