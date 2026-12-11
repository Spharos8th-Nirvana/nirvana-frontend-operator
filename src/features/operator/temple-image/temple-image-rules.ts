/**
 * 사찰 사진 규칙 (화면과 서버가 함께 씁니다)
 * - program-temple: 탭(소개 · 시설 안내)마다 최대 10장, 대표 사진은 두 탭을 통틀어 정확히 1장
 * - 파일 형식 · 크기는 프로그램 사진과 같은 Media 규칙 (program-image/image-rules.ts)
 */
import type { TempleImageUsage } from "@/features/operator/api/operator-temple-api";

export const TEMPLE_IMAGES_PER_TAB = 10;

export const templeImageTabs: { usage: TempleImageUsage; label: string; description: string }[] = [
  {
    usage: "INTRODUCTION",
    label: "소개 사진",
    description: "사찰 상세의 소개 탭에 보여요.",
  },
  {
    usage: "GUIDE",
    label: "시설 안내 사진",
    description: "숙소 · 명상실 같은 시설 안내 탭에 보여요.",
  },
];
