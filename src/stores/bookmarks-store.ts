import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import type {
  CreateFolderPayload,
  UpdateFolderPayload,
  UpdateBookmarkPayload,
} from '@/services/bookmarks-service';
import type {
  BookmarkFolderNode,
  BookmarkIndexItem,
  RecentBookmarkOpenRecord,
} from '@/types/bookmarks';

type BookmarkPinMap = Record<string, number>;
type BookmarkRecentOpenMap = Record<string, RecentBookmarkOpenRecord>;

interface FolderTreeOption {
  value: string;
  title: string;
  children?: FolderTreeOption[];
}

const LEGACY_SHELL_MESSAGE = 'bookmarks-store is a temporary legacy shell and should not be reattached to the active flow.';

export const useBookmarksStore = defineStore('bookmarks', () => {
  const isReady = ref(true);
  const isLoading = ref(false);
  const hasError = ref(true);
  const errorMessage = ref<string | null>(LEGACY_SHELL_MESSAGE);

  const folderNodes = ref<BookmarkFolderNode[]>([]);
  const bookmarkItems = ref<BookmarkIndexItem[]>([]);
  const currentFolderId = ref('');
  const lastUpdatedAt = ref<number | null>(null);
  const pinnedBookmarkMap = ref<BookmarkPinMap>({});
  const recentOpenedBookmarkMap = ref<BookmarkRecentOpenMap>({});

  const breadcrumbFolders = computed<BookmarkFolderNode[]>(() => []);
  const currentFolder = computed<BookmarkFolderNode | null>(() => null);
  const currentFolders = computed<BookmarkFolderNode[]>(() => []);
  const currentBookmarks = computed<BookmarkIndexItem[]>(() => []);
  const pinnedBookmarks = computed<BookmarkIndexItem[]>(() => []);
  const recentOpenedBookmarks = computed<BookmarkIndexItem[]>(() => []);
  const folderTreeOptions = computed<FolderTreeOption[]>(() => []);

  // Task 3 之后书签域只保留壳，防止旧 scaffold 在 typecheck 阶段断编。
  function setCurrentFolder(folderId: string): boolean {
    void folderId;
    return false;
  }

  // 旧入口先保留空实现，等 Task 8 再整体删除。
  function goToFolder(folderId: string): void {
    void folderId;
  }

  // 旧导航逻辑已经不再参与主链路，这里保持无副作用返回。
  function goToParentFolder(): void {}

  // 兼容旧卡片组件的布尔判断，默认返回未置顶。
  function isBookmarkPinned(bookmarkId: string): boolean {
    void bookmarkId;
    return false;
  }

  // 兼容旧展示逻辑，空壳阶段统一返回 0。
  function getBookmarkPinTime(bookmarkId: string): number {
    void bookmarkId;
    return 0;
  }

  // 兼容旧展示逻辑，空壳阶段不返回任何打开记录。
  function getBookmarkRecentOpenRecord(bookmarkId: string): RecentBookmarkOpenRecord | null {
    void bookmarkId;
    return null;
  }

  // 旧初始化入口保留为 no-op，避免外部调用时报错。
  async function bootstrap(entryFolderId: string): Promise<void> {
    void entryFolderId;
    isReady.value = true;
  }

  // 共享域迁移期间不再刷新 Chrome 书签数据。
  async function refreshFromChrome(entryFolderId: string): Promise<void> {
    void entryFolderId;
  }

  // 旧编辑动作暂时停用，明确返回 false 让调用方可感知失败。
  async function updateBookmark(
    bookmarkId: string,
    payload: UpdateBookmarkPayload,
    entryFolderId: string
  ): Promise<boolean> {
    void bookmarkId;
    void payload;
    void entryFolderId;
    return false;
  }

  // 旧删除动作暂时停用，明确返回 false 让调用方可感知失败。
  async function deleteBookmark(bookmarkId: string, entryFolderId: string): Promise<boolean> {
    void bookmarkId;
    void entryFolderId;
    return false;
  }

  // 旧批量删除动作暂时停用，明确返回 false 让调用方可感知失败。
  async function deleteBookmarks(bookmarkIds: string[], entryFolderId: string): Promise<boolean> {
    void bookmarkIds;
    void entryFolderId;
    return false;
  }

  // 旧目录删除动作暂时停用，明确返回 false 让调用方可感知失败。
  async function deleteFolder(folderId: string, entryFolderId: string): Promise<boolean> {
    void folderId;
    void entryFolderId;
    return false;
  }

  // 旧目录创建动作暂时停用，明确返回 false 让调用方可感知失败。
  async function createFolder(payload: CreateFolderPayload, entryFolderId: string): Promise<boolean> {
    void payload;
    void entryFolderId;
    return false;
  }

  // 旧目录更新动作暂时停用，明确返回 false 让调用方可感知失败。
  async function updateFolder(
    folderId: string,
    payload: UpdateFolderPayload,
    entryFolderId: string
  ): Promise<boolean> {
    void folderId;
    void payload;
    void entryFolderId;
    return false;
  }

  // 旧缓存入口保留空实现，避免页面壳还在引用时抛错。
  async function loadCache(entryFolderId: string): Promise<void> {
    void entryFolderId;
  }

  // 旧置顶交互暂时停用，避免继续投资 bookmark 行为。
  async function toggleBookmarkPin(bookmarkId: string): Promise<boolean> {
    void bookmarkId;
    return false;
  }

  // 旧打开记录入口保留空壳，方便旧 UI 平滑退场。
  async function recordBookmarkOpened(bookmarkId: string): Promise<boolean> {
    void bookmarkId;
    return false;
  }

  // 清空动作在空壳阶段直接清本地状态并返回成功。
  async function clearRecentOpenedBookmarks(): Promise<boolean> {
    recentOpenedBookmarkMap.value = {};
    return true;
  }

  // 旧自动刷新入口保留 no-op，避免外部 watcher 报错。
  function startAutoRefresh(getEntryFolderId: () => string): void {
    void getEntryFolderId;
  }

  // 旧自动刷新入口保留 no-op，避免外部 watcher 报错。
  function stopAutoRefresh(): void {}

  return {
    isReady,
    isLoading,
    hasError,
    errorMessage,
    folderNodes,
    bookmarkItems,
    currentFolderId,
    lastUpdatedAt,
    pinnedBookmarkMap,
    recentOpenedBookmarkMap,
    breadcrumbFolders,
    currentFolder,
    currentFolders,
    currentBookmarks,
    pinnedBookmarks,
    recentOpenedBookmarks,
    folderTreeOptions,
    isBookmarkPinned,
    setCurrentFolder,
    goToFolder,
    goToParentFolder,
    bootstrap,
    refreshFromChrome,
    updateBookmark,
    deleteBookmark,
    deleteBookmarks,
    deleteFolder,
    createFolder,
    updateFolder,
    loadCache,
    toggleBookmarkPin,
    recordBookmarkOpened,
    clearRecentOpenedBookmarks,
    startAutoRefresh,
    stopAutoRefresh,
    getBookmarkPinTime,
    getBookmarkRecentOpenRecord,
  };
});
