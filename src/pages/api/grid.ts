import type { APIRoute } from 'astro';
import { gridResponse } from '../../lib/grid/respond';

export const prerender = false;

export const GET: APIRoute = () => gridResponse();
