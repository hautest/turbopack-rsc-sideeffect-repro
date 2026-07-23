'use client';

import './a-style.css';

import { recordMarker } from '@/markers';

recordMarker('A', "서버 컴포넌트(layout)가 side-effect import 한 'use client' 모듈 (CSS import 포함)");
