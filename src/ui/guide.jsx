import React from 'react';
import { EXAMPLES } from '../data/examples.js';
import { HELP_TOPICS, ENGINE_GUIDES } from '../data/guidance.js';
import { EXAMPLE_THUMBNAILS } from '../data/example-thumbnails.js';
import { WORKSPACE_HELP } from '../data/help.js';

export function Guide({onApply,onSave}) {
  return <details className="guide" lang="ko">
    <summary>예제 5개 · 사용 도움말</summary>
    <p>{WORKSPACE_HELP.texture.description} 용암 색상이나 흑백 마스크·채널별 데이터가 필요할 때 사용하세요.</p>
    <p>표면 색·요철·거칠기를 함께 보려면 상단 ‘재질 제작’을 선택하세요. Color Ramp는 높이의 색상 변환이고, Height 기반 AO·Curvature·Edge는 추정 데이터입니다. Height를 패킹해도 Roughness가 되지는 않습니다. 이 도구는 재질 5맵 세트와 3D 미리보기를 제공하지 않습니다.</p>
    <p>예제 적용은 전체 설정을 교체합니다. Undo로 이전 작업을 복원할 수 있습니다. 아래 이미지는 96px로 계산한 예제입니다.</p>
    {EXAMPLES.map(item=><article key={item.id} className="example-card">
      <h2>{item.title}</h2>
      <img src={EXAMPLE_THUMBNAILS[item.id]} width="96" height="96" alt={`${item.title} ${item.settings.useColorRamp?'Color Ramp':'Height'} 예제`}/>
      <p>{item.role}</p>
      <p>주요 값: {item.controls.map(key=>`${key}=${item.settings[key]}`).join(' · ')}</p>
      <p>{item.direction}</p>
      <ol>{item.steps.map(step=><li key={step}>{step}</li>)}</ol>
      <p>한계: {item.limits}</p>
      <button type="button" onClick={()=>onApply(item.settings)}>이 예제 적용</button>
      <button type="button" onClick={()=>onSave(item.settings)}>예제 프로젝트 JSON</button>
    </article>)}
    {HELP_TOPICS.map(topic=><section key={topic.title}>
      <h2>{topic.title}</h2>
      <p>{topic.role}</p><p>주요 값: {topic.values}</p><p>{topic.direction}</p>
      <p>예시: {topic.example}</p><p>한계: {topic.limits}</p>
    </section>)}
    <h2>엔진에 사용할 때</h2>
    {ENGINE_GUIDES.map(guide=><p key={guide.title}>{guide.text} <a href={guide.url} target="_blank" rel="noreferrer">{guide.title} 공식 문서</a></p>)}
    <p>외부 문서 링크는 인터넷 연결이 필요합니다. 이 도구에서 엔진 임포트·셰이더 검증을 수행한 것은 아닙니다.</p>
  </details>;
}
