export type YouTubeVideo = {
    videoId: string;
    title: string;
    channelTitle: string;
    publishedAt: string;
    thumbnailUrl: string;
  };
  
  export async function youtubeSearch({
    keyword,
    goal,
    maxResults = 20,
  }: {
    keyword: string;
    goal: string;
    maxResults?: number;
  }): Promise<YouTubeVideo[]> {
    const q = encodeURIComponent(`${keyword} ${goal}`);
    const key = process.env.YOUTUBE_API_KEY;
  
    if (!key) throw new Error("Missing YOUTUBE_API_KEY");
  
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=${maxResults}&q=${q}&key=${key}`;
  
    const res = await fetch(url);
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`YouTube API error: ${txt}`);
    }
  
    const data = await res.json();
  
    return (data.items || []).map((item: any) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
      thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
    }));
  }
  