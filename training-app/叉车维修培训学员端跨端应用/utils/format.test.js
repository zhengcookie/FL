const path = require('path');
const { loadUts } = require('./utsHarness');

const { formatDate, formatDuration, formatMinutes, shortDate, formatCountCompact } =
  loadUts(path.join(__dirname, 'format.uts'), { API_BASE_URL: '' });
// 测试用例
describe('格式化工具函数', () => {
  describe('formatDate', () => {
    it('应该正确格式化日期', () => {
      const timestamp = new Date('2026-09-02T10:30:45').getTime();
      expect(formatDate(timestamp)).toBe('2026-09-02 10:30');
    });

    it('应该支持自定义格式', () => {
      const timestamp = new Date('2026-09-02T10:30:45').getTime();
      expect(formatDate(timestamp, 'YYYY/MM/DD')).toBe('2026/09/02');
    });

    it('应该返回空字符串对于无效时间戳', () => {
      expect(formatDate(0)).toBe('');
      expect(formatDate(-1)).toBe('');
    });
  });

  describe('formatDuration', () => {
    it('应该正确格式化秒数', () => {
      expect(formatDuration(0)).toBe('0s');
      expect(formatDuration(30)).toBe('30s');
      expect(formatDuration(90)).toBe('1m 30s');
      expect(formatDuration(3600)).toBe('1h 0m');
      expect(formatDuration(3661)).toBe('1h 1m');
    });
  });

  describe('formatMinutes', () => {
    it('应该正确格式化分钟数', () => {
      expect(formatMinutes(0)).toBe('0 分钟');
      expect(formatMinutes(30)).toBe('30 分钟');
      expect(formatMinutes(90)).toBe('1 小时 30 分钟');
    });
  });

  describe('shortDate', () => {
    it('应该提取日期中的 MM-DD', () => {
      expect(shortDate('2026-09-02')).toBe('09-02');
      expect(shortDate('2026-12-25')).toBe('12-25');
    });

    it('应该处理短字符串', () => {
      expect(shortDate('2026-09')).toBe('2026-09');
      expect(shortDate('2026')).toBe('2026');
      expect(shortDate(null)).toBe(null);
    });
  });

  describe('formatCountCompact', () => {
    it('应该正确格式化数字', () => {
      expect(formatCountCompact(0)).toBe('0');
      expect(formatCountCompact(50)).toBe('50');
      expect(formatCountCompact(99)).toBe('99');
      expect(formatCountCompact(100)).toBe('99+');
      expect(formatCountCompact(500)).toBe('99+');
      expect(formatCountCompact(999)).toBe('99+');
      expect(formatCountCompact(1000)).toBe('999+');
      expect(formatCountCompact(5000)).toBe('999+');
      expect(formatCountCompact(9999)).toBe('999+');
      expect(formatCountCompact(10000)).toBe('9999+');
      expect(formatCountCompact(50000)).toBe('9999+');
    });
  });
});
