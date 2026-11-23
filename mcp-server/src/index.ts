import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { CHART_TYPES, getChartData, querySnapshot, refreshData, takeSnapshot } from './service';
import type { ChartType, RefreshType } from './service';

const ChartTypeSchema = z.enum(CHART_TYPES);
const RefreshTypeSchema = z.enum(['all', 'cbbc', 'warrant']);

function jsonContent(value: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(value, null, 2),
      },
    ],
  };
}

function errorContent(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return jsonContent({ success: false, error: 'TOOL_ERROR', message });
}

const server = new McpServer({
  name: 'hk-derivatives',
  version: '1.0.0',
});

server.registerTool(
  'refresh_data',
  {
    title: '刷新港股衍生品数据',
    description: '强制从 HKEX 拉取最新 CBBC 和/或窝轮数据，跳过缓存。',
    inputSchema: {
      type: RefreshTypeSchema.optional().default('all').describe('刷新类型：all/cbbc/warrant'),
    },
  },
  async ({ type }) => {
    try {
      return jsonContent(await refreshData(type as RefreshType));
    } catch (error) {
      return errorContent(error);
    }
  }
);

server.registerTool(
  'get_chart_data',
  {
    title: '获取实时图表数据',
    description: '自动加载数据并返回某只股票某个图表在指定街货率过滤条件下的当前统计数据，不保存快照。',
    inputSchema: {
      underlying: z.string().min(1).describe('正股代码，如 00700'),
      chartType: ChartTypeSchema.describe('图表类型'),
      osPctMin: z.number().min(0).max(100).optional().default(0).describe('街货率下限'),
      osPctMax: z.number().min(0).max(100).optional().default(100).describe('街货率上限'),
    },
  },
  async ({ underlying, chartType, osPctMin, osPctMax }) => {
    try {
      return jsonContent(await getChartData({ underlying, chartType: chartType as ChartType, osPctMin, osPctMax }));
    } catch (error) {
      return errorContent(error);
    }
  }
);

server.registerTool(
  'take_snapshot',
  {
    title: '截取图表快照',
    description: '自动加载数据，为指定正股截取一个或多个图表的当日快照；同日同图表同股票覆盖。',
    inputSchema: {
      underlying: z.string().min(1).describe('正股代码，如 00700'),
      chartTypes: z.array(ChartTypeSchema).optional().describe('图表类型列表；不提供则截取全部四类图表'),
      osPctMin: z.number().min(0).max(100).optional().default(0).describe('街货率下限'),
      osPctMax: z.number().min(0).max(100).optional().default(100).describe('街货率上限'),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('快照日期，默认今天，格式 YYYY-MM-DD'),
    },
  },
  async ({ underlying, chartTypes, osPctMin, osPctMax, date }) => {
    try {
      return jsonContent(await takeSnapshot({
        underlying,
        chartTypes: chartTypes as ChartType[] | undefined,
        osPctMin,
        osPctMax,
        date,
      }));
    } catch (error) {
      return errorContent(error);
    }
  }
);

server.registerTool(
  'query_snapshot',
  {
    title: '查询图表快照',
    description: '查询某只股票某个图表的指定日期快照；未提供日期时返回最新快照。',
    inputSchema: {
      underlying: z.string().min(1).describe('正股代码，如 00700'),
      chartType: ChartTypeSchema.describe('图表类型'),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('快照日期，格式 YYYY-MM-DD；不提供则查询最新'),
    },
  },
  async ({ underlying, chartType, date }) => {
    try {
      return jsonContent(await querySnapshot({ underlying, chartType: chartType as ChartType, date }));
    } catch (error) {
      return errorContent(error);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
