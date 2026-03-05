"use client";

import { useState } from 'react';

export default function Home() {
  const [topic, setTopic] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [script, setScript] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [error, setError] = useState('');
  
  const handleGenerate = async () => {
    if (!topic.trim()) {
      setError('주제를 입력해주세요.');
      return;
    }

    setIsLoading(true);
    setError('');
    setScript('');
    setVideoUrl('');

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ topic }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate video');
      }

      setScript(data.script);
      setVideoUrl(data.videoUrl);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8 font-sans">
      <header className="flex justify-between items-center mb-16 max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-600">
          AI Shorts Gen
        </h1>
        <button className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm font-medium transition-colors border border-gray-700">
          로그인 / 결제
        </button>
      </header>

      <main className="max-w-2xl mx-auto flex flex-col items-center">
        <div className="text-center mb-10">
          <h2 className="text-4xl font-extrabold mb-4">
            텍스트 한 줄로 <span className="text-purple-400">쇼츠 영상</span> 완성
          </h2>
          <p className="text-gray-400">
            주제만 입력하세요. 대본부터 나레이션, 배경 영상 합성까지 AI가 알아서 해줍니다.
          </p>
        </div>

        <div className="w-full bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-2xl">
          <div className="mb-4">
            <label htmlFor="topic" className="block text-sm font-medium text-gray-300 mb-2">
              어떤 영상을 만들까요? (주제 또는 URL)
            </label>
            <input
              id="topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="예: 현대인들이 잠을 잘 자는 방법 3가지"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={isLoading}
            className={`w-full py-3 px-4 rounded-xl font-bold text-lg transition-all ${
              isLoading
                ? 'bg-gray-600 cursor-not-allowed'
                : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-lg shadow-purple-500/30'
            }`}
          >
            {isLoading ? '영상 합성 중 (약 30초 소요, 창을 닫지 마세요)...' : 'Generate Video (1 Credit)'}
          </button>

          {error && (
            <div className="mt-4 p-3 bg-red-900/50 border border-red-500 rounded-lg text-red-200 text-sm">
              ⚠️ {error}
            </div>
          )}
        </div>

        {script && (
          <div className="w-full mt-8 p-6 bg-gray-800 rounded-2xl border border-gray-700 shadow-xl animate-fade-in-up">
            <h3 className="text-xl font-bold mb-4 text-purple-400">🎉 완성된 쇼츠 영상!</h3>
            
            {videoUrl && (
              <div className="mb-6 flex justify-center">
                <video 
                  src={videoUrl} 
                  controls 
                  autoPlay
                  className="rounded-xl border border-gray-700 shadow-lg max-h-[600px] w-auto" 
                />
              </div>
            )}
            
            <h4 className="text-sm font-bold text-gray-400 mb-2">대본 원문</h4>
            <div className="bg-gray-900 p-4 rounded-xl whitespace-pre-wrap text-gray-300 text-sm leading-relaxed border border-gray-700">
              {script}
            </div>
            
            <div className="mt-6 flex justify-end gap-3">
              <a 
                href={videoUrl}
                download="ai_shorts.mp4"
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-sm font-bold transition-colors text-white"
              >
                💾 MP4 다운로드
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
