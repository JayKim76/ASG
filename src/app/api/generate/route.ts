import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req: Request) {
  try {
    const { topic } = await req.json();

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    const PEXELS_KEY = process.env.PEXELS_API_KEY;
    if (!PEXELS_KEY) {
      throw new Error("Pexels API Key is missing");
    }

    // 1. Generate Script & Keyword
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: "너는 유튜브 쇼츠 전문가야. 주어진 주제에 대해 20초 분량의 대본을 작성해. 그리고 이 영상을 꾸밀 배경 영상 검색용 '영단어 1개'를 대본 맨 마지막 줄에 [KEYWORD: 단어] 형식으로 추가해줘. (예: [KEYWORD: technology])"
        },
        { role: 'user', content: `주제: ${topic}` }
      ],
    });

    let fullText = response.choices[0].message.content || '';
    const keywordMatch = fullText.match(/\[KEYWORD:\s*(.*?)\]/i);
    let searchKeyword = "abstract";
    if (keywordMatch && keywordMatch[1]) {
      searchKeyword = keywordMatch[1].trim();
      fullText = fullText.replace(keywordMatch[0], '').trim();
    }
    const script = fullText;

    // 2. TTS
    const mp3Response = await openai.audio.speech.create({
      model: "tts-1",
      voice: "alloy",
      input: script,
    });
    
    const tmpDir = path.join(process.cwd(), 'public', 'tmp');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    const audioId = Date.now().toString();
    const audioPath = path.join(tmpDir, `${audioId}.mp3`);
    const buffer = Buffer.from(await mp3Response.arrayBuffer());
    fs.writeFileSync(audioPath, buffer);

    // 3. Pexels Video Fetch
    const pexelsRes = await axios.get(`https://api.pexels.com/videos/search?query=${encodeURIComponent(searchKeyword)}&per_page=1&orientation=portrait`, {
      headers: { Authorization: PEXELS_KEY }
    });

    if (!pexelsRes.data.videos || pexelsRes.data.videos.length === 0) {
      throw new Error("No background video found for keyword: " + searchKeyword);
    }

    // Find a decent resolution HD video file (not too huge to process fast)
    const videoFiles = pexelsRes.data.videos[0].video_files;
    let targetVideoUrl = videoFiles[0].link;
    for (const vf of videoFiles) {
        if (vf.quality === 'hd' && vf.width === 1080) {
            targetVideoUrl = vf.link;
            break;
        }
    }

    const bgVideoPath = path.join(tmpDir, `${audioId}_bg.mp4`);
    const writer = fs.createWriteStream(bgVideoPath);
    const videoStream = await axios({
        url: targetVideoUrl,
        method: 'GET',
        responseType: 'stream'
    });
    
    videoStream.data.pipe(writer);
    
    await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
    });

    // 4. Merge Video + Audio using ffmpeg
    const outVideoPath = path.join(tmpDir, `${audioId}_final.mp4`);
    // This command loops the video if shorter than audio, and cuts the output to exactly the audio length.
    const ffmpegCmd = `ffmpeg -stream_loop -1 -i ${bgVideoPath} -i ${audioPath} -c:v copy -c:a aac -shortest ${outVideoPath}`;
    
    await execPromise(ffmpegCmd);

    // Provide the final URL to the client
    const videoUrl = `/tmp/${audioId}_final.mp4`;

    return NextResponse.json({ 
      script,
      videoUrl 
    });

  } catch (error) {
    console.error('Error generating video:', error);
    const errorMessage = error instanceof Error ? error.message : 'An error occurred during generation.';
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
