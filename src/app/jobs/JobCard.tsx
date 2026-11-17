export interface Job {
  id: string;
  topic: string;
  prompt?: string | null;
  script?: string | null;
  voiceover?: string | null;
  scenePrompts: any[];
  metadata: any;
  status: string;
  videoPath?: string | null;
  previewPath?: string | null;
  scheduledFor?: string | null;
  platforms: string[];
  platformsJson: any;
  youtubeVideoId?: string | null;
  metaPostId?: string | null;
  rejectionReason?: string | null;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function JobCard() {
  return null;
}