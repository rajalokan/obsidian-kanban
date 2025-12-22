import animateScrollTo from 'animated-scroll-to';
import classcat from 'classcat';
import update from 'immutability-helper';
import { App, Modal, Notice, moment } from 'obsidian';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/compat';
import { KanbanView } from 'src/KanbanView';
import { StateManager } from 'src/StateManager';
import { useIsAnythingDragging } from 'src/dnd/components/DragOverlay';
import { ScrollContainer } from 'src/dnd/components/ScrollContainer';
import { SortPlaceholder } from 'src/dnd/components/SortPlaceholder';
import { Sortable } from 'src/dnd/components/Sortable';
import { createHTMLDndHandlers } from 'src/dnd/managers/DragManager';
import { t } from 'src/lang/helpers';

import { DndScope } from '../dnd/components/Scope';
import { getBoardModifiers } from '../helpers/boardModifiers';
import { frontmatterKey } from '../parsers/common';
import { Icon } from './Icon/Icon';
import { Lanes } from './Lane/Lane';
import { LaneForm } from './Lane/LaneForm';
import { TableView } from './Table/Table';
import { KanbanContext, SearchContext } from './context';
import { baseClassName, c, escapeRegExpStr, useSearchValue } from './helpers';
import { DataTypes, Item } from './types';

const boardScrollTiggers = [DataTypes.Item, DataTypes.Lane];
const boardAccepts = [DataTypes.Lane];

interface KanbanProps {
  stateManager: StateManager;
  view: KanbanView;
}

type RenameSubmit = (oldTag: string, newTag: string) => boolean | void;

class RenameTagModal extends Modal {
  private onSubmit: RenameSubmit;
  private oldTag = '';
  private newTag = '';
  private handleOutsideClick: (evt: MouseEvent) => void;
  private bgEl: HTMLElement | null = null;

  constructor(app: App, onSubmit: RenameSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }

  private submit() {
    const shouldClose = this.onSubmit(this.oldTag, this.newTag);
    if (shouldClose !== false) {
      this.close();
    }
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass(c('rename-tag-modal-container'));
    this.bgEl = this.modalEl.parentElement;
    this.bgEl?.addClass(c('rename-tag-modal-bg'));

    const wrapper = contentEl.createDiv({ cls: c('rename-tag-modal') });

    const oldInput = wrapper.createEl('input', {
      type: 'text',
      placeholder: '#old/tag',
      cls: c('rename-tag-input'),
    });
    oldInput.addEventListener('input', (evt) => {
      this.oldTag = (evt.target as HTMLInputElement).value;
    });
    oldInput.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter') {
        evt.preventDefault();
        newInput.focus();
      }
    });

    const newInput = wrapper.createEl('input', {
      type: 'text',
      placeholder: '#new/tag',
      cls: c('rename-tag-input'),
    });
    newInput.addEventListener('input', (evt) => {
      this.newTag = (evt.target as HTMLInputElement).value;
    });
    newInput.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter') {
        evt.preventDefault();
        this.submit();
      }
    });

    oldInput.focus();

    this.handleOutsideClick = (evt: MouseEvent) => {
      if (evt.target === this.modalEl) {
        this.close();
      }
    };
    this.modalEl.addEventListener('click', this.handleOutsideClick);
  }

  onClose() {
    if (this.handleOutsideClick) {
      this.modalEl.removeEventListener('click', this.handleOutsideClick);
    }
    this.bgEl?.removeClass(c('rename-tag-modal-bg'));
    this.contentEl.empty();
  }
}

const normalizeTagInput = (value: string) => {
  const trimmed = value?.trim();
  if (!trimmed) return '';
  const withoutHash = trimmed.replace(/^#+/, '');
  return withoutHash ? `#${withoutHash}` : '';
};

function getCSSClass(frontmatter: Record<string, any>): string[] {
  const classes = [];
  if (Array.isArray(frontmatter.cssclass)) {
    classes.push(...frontmatter.cssclass);
  } else if (typeof frontmatter.cssclass === 'string') {
    classes.push(frontmatter.cssclass);
  }
  if (Array.isArray(frontmatter.cssclasses)) {
    classes.push(...frontmatter.cssclasses);
  } else if (typeof frontmatter.cssclasses === 'string') {
    classes.push(frontmatter.cssclasses);
  }

  return classes;
}

export const Kanban = ({ view, stateManager }: KanbanProps) => {
  const boardData = stateManager.useState();
  const isAnythingDragging = useIsAnythingDragging();

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [epicFilterMode, setEpicFilterMode] = useState<'all' | 'thisWeek' | 'later' | 'wishlist'>(
    'thisWeek'
  );

  const [isLaneFormVisible, setIsLaneFormVisible] = useState<boolean>(
    boardData?.children.length === 0
  );

  const filePath = stateManager.file.path;
  const maxArchiveLength = stateManager.useSetting('max-archive-size');
  const dateColors = stateManager.useSetting('date-colors');
  const tagColors = stateManager.useSetting('tag-colors');
  const boardView = view.useViewState(frontmatterKey);

  const closeLaneForm = useCallback(() => {
    if (boardData?.children.length > 0) {
      setIsLaneFormVisible(false);
    }
  }, [boardData?.children.length]);

  const applySearch = useCallback(
    (query: string) => {
      const trimmed = query ? (query.startsWith('#') ? query : `#${query}`) : '';
      if (!trimmed) {
        setIsSearching(false);
        setSearchQuery('');
        setDebouncedSearchQuery('');
      } else {
        setIsSearching(true);
        setSearchQuery(trimmed);
        setDebouncedSearchQuery(trimmed);
      }
    },
    [setIsSearching, setSearchQuery, setDebouncedSearchQuery]
  );

  useEffect(() => {
    if (boardData?.children.length === 0 && !stateManager.hasError()) {
      setIsLaneFormVisible(true);
    }
  }, [boardData?.children.length, stateManager]);

  const applySearch = useCallback(
    (query: string) => {
      const trimmed = query ? (query.startsWith('#') ? query : `#${query}`) : '';
      if (!trimmed) {
        setIsSearching(false);
        setSearchQuery('');
        setDebouncedSearchQuery('');
      } else {
        setIsSearching(true);
        setSearchQuery(trimmed);
        setDebouncedSearchQuery(trimmed);
      }
    },
    [setIsSearching, setSearchQuery, setDebouncedSearchQuery]
  );

  const onNewLane = useCallback(() => {
    rootRef.current?.win.setTimeout(() => {
      const board = rootRef.current?.getElementsByClassName(c('board'));

      if (board?.length) {
        animateScrollTo([board[0].scrollWidth, 0], {
          elementToScroll: board[0],
          speed: 300,
          minDuration: 150,
          easing: (x: number) => {
            return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
          },
        });
      }
    });
  }, []);

  useEffect(() => {
    const onSearchHotkey = (data: { commandId: string; data: string }) => {
      if (data.commandId === 'editor:open-search') {
        if (typeof data.data === 'string') {
          setIsSearching(true);
          setSearchQuery(data.data);
          setDebouncedSearchQuery(data.data);
        } else {
          setIsSearching((val) => !val);
        }
      }
    };

    const showLaneForm = () => {
      setIsLaneFormVisible(true);
    };

    view.emitter.on('hotkey', onSearchHotkey);
    view.emitter.on('showLaneForm', showLaneForm);

    return () => {
      view.emitter.off('hotkey', onSearchHotkey);
      view.emitter.off('showLaneForm', showLaneForm);
    };
  }, [view]);

  useEffect(() => {
    if (isSearching) {
      searchRef.current?.focus();
    }
  }, [isSearching]);

  useEffect(() => {
    const win = view.getWindow();
    const trimmed = searchQuery.trim();
    let id: number;

    if (trimmed) {
      id = win.setTimeout(() => {
        setDebouncedSearchQuery(trimmed);
      }, 250);
    } else {
      setDebouncedSearchQuery('');
    }

    return () => {
      win.clearTimeout(id);
    };
  }, [searchQuery, view]);

  useEffect(() => {
    if (maxArchiveLength === undefined || maxArchiveLength === -1) {
      return;
    }

    if (typeof maxArchiveLength === 'number' && boardData?.data.archive.length > maxArchiveLength) {
      stateManager.setState((board) =>
        update(board, {
          data: {
            archive: {
              $set: board.data.archive.slice(maxArchiveLength * -1),
            },
          },
        })
      );
    }
  }, [boardData?.data.archive.length, maxArchiveLength]);

  const renameTagsAcrossBoard = useCallback(
    (source: string, target: string) => {
      const normalizedSource = normalizeTagInput(source);
      const normalizedTarget = normalizeTagInput(target);

      if (!normalizedSource || !normalizedTarget) {
        new Notice('Please enter both source and target tags.');
        return false;
      }

      if (normalizedSource === normalizedTarget) {
        new Notice('Source and target tags are the same.');
        return false;
      }

      const sourceParts = normalizedSource.slice(1).split('/');
      const targetParts = normalizedTarget.slice(1).split('/');
      const escapedSource = escapeRegExpStr(sourceParts.join('/'));
      const boundary = '(?=$|[\\s.,;:!?)\\]]|/)';
      const replaceInTitle = (title: string) =>
        (title || '').replace(
          new RegExp(`(^|\\s)#${escapedSource}${boundary}`, 'g'),
          (_match, prefix) => {
            return `${prefix}#${targetParts.join('/')}`;
          }
        );

      const replaceTagParts = (tag: string) => {
        const withoutHash = (tag || '').replace(/^#/, '');
        const parts = withoutHash.split('/');
        for (let i = 0; i < sourceParts.length; i++) {
          if (parts[i] !== sourceParts[i]) return tag;
        }
        const nextParts = [...targetParts, ...parts.slice(sourceParts.length)];
        return `#${nextParts.join('/')}`;
      };

      const mapItems = (items: Item[]) => {
        let changed = false;
        const nextItems = items.map((item) => {
          const updatedTitle = replaceInTitle(item.data.titleRaw || '');
          if (updatedTitle !== item.data.titleRaw) {
            changed = true;
            return stateManager.updateItemContent(item, updatedTitle);
          }

          const tags = item.data.metadata?.tags;
          if (tags?.length) {
            const nextTags = tags.map(replaceTagParts);
            if (nextTags.some((t, idx) => t !== tags[idx])) {
              changed = true;
              return update(item, {
                data: {
                  metadata: {
                    tags: { $set: Array.from(new Set(nextTags)) },
                  },
                },
              });
            }
          }

          return item;
        });

        return { items: changed ? nextItems : items, changed };
      };

      let hasChanges = false;

      stateManager.setState((board) => {
        const nextLanes = board.children.map((lane) => {
          const { items, changed } = mapItems(lane.children);
          if (changed) {
            hasChanges = true;
            return update(lane, { children: { $set: items } });
          }
          return lane;
        });

        const archiveResult = mapItems(board.data.archive || []);
        if (archiveResult.changed) hasChanges = true;

        if (!hasChanges) return board;

        return update(board, {
          children: { $set: nextLanes },
          data: { archive: { $set: archiveResult.items } },
        });
      });

      if (hasChanges) {
        new Notice(`Renamed ${normalizedSource} to ${normalizedTarget}`);
        return true;
      }

      new Notice(`No cards use ${normalizedSource}`);
      return false;
    },
    [stateManager]
  );

  useEffect(() => {
    const onRenameTag = () => {
      const modal = new RenameTagModal(view.app, (from, to) => renameTagsAcrossBoard(from, to));
      modal.open();
    };

    view.emitter.on('rename-tag', onRenameTag);
    return () => view.emitter.off('rename-tag', onRenameTag);
  }, [renameTagsAcrossBoard, view]);

  const boardModifiers = useMemo(() => {
    return getBoardModifiers(view, stateManager);
  }, [stateManager, view]);

  const tagTree = useMemo(() => {
    const top = ['work', 'aidug', 'personal', 'household'];
    const tree: Record<
      string,
      Map<string, { hasThisWeek: boolean; total: number; inLater: number; inWishlist: number }>
    > = Object.fromEntries(top.map((t) => [t, new Map()]));
    boardData?.children.forEach((lane) => {
      const laneTitle = lane.data.title?.trim().toLowerCase();
      lane.children.forEach((item) => {
        const tags = item.data.metadata?.tags || [];
        const date = item.data.metadata?.date;
        const isThisWeek = date ? date.isSame(moment(), 'isoWeek') : false;
        tags.forEach((tag: string) => {
          const parts = tag.replace(/^#/, '').split(/[\/>]+/);
          if (parts.length < 2) return;
          const root = parts[0].toLowerCase();
          const rest = parts.slice(1).join('/');
          if (!rest) return;
          if (tree[root]) {
            const current =
              tree[root].get(rest) || { hasThisWeek: false, total: 0, inLater: 0, inWishlist: 0 };
            if (isThisWeek) current.hasThisWeek = true;
            current.total += 1;
            if (laneTitle === 'later') current.inLater += 1;
            if (laneTitle === 'wishlist') current.inWishlist += 1;
            tree[root].set(rest, current);
          }
        });
      });
    });
    return tree;
  }, [boardData]);

  const kanbanContext = useMemo(() => {
    return {
      view,
      stateManager,
      boardModifiers,
      filePath,
    };
  }, [view, stateManager, boardModifiers, filePath, dateColors, tagColors]);

  const renameTagsAcrossBoard = useCallback(
    (source: string, target: string) => {
      const normalizedSource = normalizeTagInput(source);
      const normalizedTarget = normalizeTagInput(target);

      if (!normalizedSource || !normalizedTarget) {
        new Notice('Please enter both source and target tags.');
        return false;
      }

      if (normalizedSource === normalizedTarget) {
        new Notice('Source and target tags are the same.');
        return false;
      }

      const sourceParts = normalizedSource.slice(1).split('/');
      const targetParts = normalizedTarget.slice(1).split('/');
      const escapedSource = escapeRegExpStr(sourceParts.join('/'));
      const boundary = '(?=$|[\\s.,;:!?)\\]]|/)';
      const replaceInTitle = (title: string) =>
        (title || '').replace(
          new RegExp(`(^|\\s)#${escapedSource}${boundary}`, 'g'),
          (_match, prefix) => {
            return `${prefix}#${targetParts.join('/')}`;
          }
        );

      const replaceTagParts = (tag: string) => {
        const withoutHash = (tag || '').replace(/^#/, '');
        const parts = withoutHash.split('/');
        for (let i = 0; i < sourceParts.length; i++) {
          if (parts[i] !== sourceParts[i]) return tag;
        }
        const nextParts = [...targetParts, ...parts.slice(sourceParts.length)];
        return `#${nextParts.join('/')}`;
      };

      const mapItems = (items: Item[]) => {
        let changed = false;
        const nextItems = items.map((item) => {
          const updatedTitle = replaceInTitle(item.data.titleRaw || '');
          if (updatedTitle !== item.data.titleRaw) {
            changed = true;
            return stateManager.updateItemContent(item, updatedTitle);
          }

          const tags = item.data.metadata?.tags;
          if (tags?.length) {
            const nextTags = tags.map(replaceTagParts);
            if (nextTags.some((t, idx) => t !== tags[idx])) {
              changed = true;
              return update(item, {
                data: {
                  metadata: {
                    tags: { $set: Array.from(new Set(nextTags)) },
                  },
                },
              });
            }
          }

          return item;
        });

        return { items: changed ? nextItems : items, changed };
      };

      let hasChanges = false;

      stateManager.setState((board) => {
        const nextLanes = board.children.map((lane) => {
          const { items, changed } = mapItems(lane.children);
          if (changed) {
            hasChanges = true;
            return update(lane, { children: { $set: items } });
          }
          return lane;
        });

        const archiveResult = mapItems(board.data.archive || []);
        if (archiveResult.changed) hasChanges = true;

        if (!hasChanges) return board;

        return update(board, {
          children: { $set: nextLanes },
          data: { archive: { $set: archiveResult.items } },
        });
      });

      if (hasChanges) {
        new Notice(`Renamed ${normalizedSource} to ${normalizedTarget}`);
        return true;
      }

      new Notice(`No cards use ${normalizedSource}`);
      return false;
    },
    [stateManager]
  );

  useEffect(() => {
    const onRenameTag = () => {
      const modal = new RenameTagModal(view.app, (from, to) => renameTagsAcrossBoard(from, to));
      modal.open();
    };

    view.emitter.on('rename-tag', onRenameTag);
    return () => view.emitter.off('rename-tag', onRenameTag);
  }, [renameTagsAcrossBoard, view]);

  const tagTree = useMemo(() => {
    const top = ['work', 'aidug', 'personal', 'household'];
    const tree: Record<
      string,
      Map<string, { hasThisWeek: boolean; total: number; inLater: number; inWishlist: number }>
    > = Object.fromEntries(top.map((t) => [t, new Map()]));
    boardData?.children.forEach((lane) => {
      const laneTitle = lane.data.title?.trim().toLowerCase();
      lane.children.forEach((item) => {
        const tags = item.data.metadata?.tags || [];
        const date = item.data.metadata?.date;
        const isThisWeek = date ? date.isSame(moment(), 'isoWeek') : false;
        tags.forEach((tag: string) => {
          const parts = tag.replace(/^#/, '').split(/[\/>]+/);
          if (parts.length < 2) return;
          const root = parts[0].toLowerCase();
          const rest = parts.slice(1).join('/');
          if (!rest) return;
          if (tree[root]) {
            const current =
              tree[root].get(rest) || { hasThisWeek: false, total: 0, inLater: 0, inWishlist: 0 };
            if (isThisWeek) current.hasThisWeek = true;
            current.total += 1;
            if (laneTitle === 'later') current.inLater += 1;
            if (laneTitle === 'wishlist') current.inWishlist += 1;
            tree[root].set(rest, current);
          }
        });
      });
    });
    return tree;
  }, [boardData]);

  const html5DragHandlers = createHTMLDndHandlers(stateManager);

  if (boardData === null || boardData === undefined)
    return (
      <div className={c('loading')}>
        <div className="sk-pulse"></div>
      </div>
    );

  if (boardData.data.errors.length > 0) {
    return (
      <div>
        <div>Error:</div>
        {boardData.data.errors.map((e, i) => {
          return (
            <div key={i}>
              <div>{e.description}</div>
              <pre>{e.stack}</pre>
            </div>
          );
        })}
      </div>
    );
  }

  const axis = boardView === 'list' ? 'vertical' : 'horizontal';
  const searchValue = useSearchValue(
    boardData,
    debouncedSearchQuery,
    setSearchQuery,
    setDebouncedSearchQuery,
    setIsSearching
  );

  return (
    <DndScope id={view.id}>
      <KanbanContext.Provider value={kanbanContext}>
        <SearchContext.Provider value={searchValue}>
          <div
            ref={rootRef}
            className={classcat([
              baseClassName,
              {
                'something-is-dragging': isAnythingDragging,
                [c('epic-sidebar-open')]: showSidebar,
              },
              ...getCSSClass(boardData.data.frontmatter),
            ])}
            {...html5DragHandlers}
          >
            <div
              className={c('epic-sidebar-hit')}
              onMouseEnter={() => setShowSidebar(true)}
            ></div>
            <div
              className={classcat([c('epic-sidebar'), { 'is-open': showSidebar }])}
              onMouseLeave={() => setShowSidebar(false)}
            >
              <div className={c('epic-sidebar-content')}>
                <button
                  className={c('epic-sidebar-header')}
                  onClick={() => applySearch('')}
                >
                  Epics
                </button>
                <div className={c('epic-sidebar-filter-block')}>
                  {[
                    { mode: 'all', label: 'All' },
                    { mode: 'thisWeek', label: 'This week' },
                    { mode: 'later', label: 'Later' },
                    { mode: 'wishlist', label: 'Wishlist' },
                  ].map((f) => (
                    <button
                      key={f.mode}
                      className={classcat([
                        c('epic-sidebar-filter-item'),
                        { 'is-active': epicFilterMode === f.mode },
                      ])}
                      onClick={() => setEpicFilterMode(f.mode as any)}
                    >
                      <span className={c('epic-sidebar-filter-label')}>{f.label}</span>
                    </button>
                  ))}
                </div>
                <div className={c('epic-sidebar-divider')}></div>
                {['work', 'aidug', 'personal', 'household'].map((root) => {
                  const entries = Array.from(tagTree[root] || []);
                  const children = entries.filter(([, meta]) => {
                    if (epicFilterMode === 'all') return true;
                    if (epicFilterMode === 'thisWeek') return meta.hasThisWeek;
                    if (epicFilterMode === 'later') return meta.total > 0 && meta.inLater === meta.total;
                    if (epicFilterMode === 'wishlist')
                      return meta.total > 0 && meta.inWishlist === meta.total;
                    return true;
                  });
                  if (children.length === 0) return null;
                  return (
                    <div key={root} className={c('epic-sidebar-group')}>
                      <button
                        className={c('epic-sidebar-group-title')}
                        onClick={() => applySearch(root)}
                      >
                        {root}
                      </button>
                      <div className={c('epic-sidebar-group-items')}>
                        {children.map(([child]) => {
                          const label = child.includes('/') ? child.split('/').pop() : child;
                          const query = `${root}/${child}`;
                          return (
                            <button
                              key={query}
                              className={c('epic-sidebar-item')}
                              onClick={() => {
                                applySearch(query);
                              }}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {(isLaneFormVisible || boardData.children.length === 0) && (
              <LaneForm onNewLane={onNewLane} closeLaneForm={closeLaneForm} />
            )}
            {isSearching && (
              <div className={c('search-wrapper')}>
                <input
                  ref={searchRef}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery((e.target as HTMLInputElement).value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                      (e.target as HTMLInputElement).blur();
                      setIsSearching(false);
                    }
                  }}
                  type="text"
                  className={c('filter-input')}
                  placeholder={t('Search...')}
                />
                <a
                  className={`${c('search-cancel-button')} clickable-icon`}
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearchQuery('');
                    setIsSearching(false);
                  }}
                  aria-label={t('Cancel')}
                >
                  <Icon name="lucide-x" />
                </a>
              </div>
            )}
            {boardView === 'table' ? (
              <TableView boardData={boardData} stateManager={stateManager} />
            ) : (
              <ScrollContainer
                id={view.id}
                className={classcat([
                  c('board'),
                  {
                    [c('horizontal')]: boardView !== 'list',
                    [c('vertical')]: boardView === 'list',
                    'is-adding-lane': isLaneFormVisible,
                  },
                ])}
                triggerTypes={boardScrollTiggers}
              >
                <div>
                  <Sortable axis={axis}>
                    <Lanes lanes={boardData.children} collapseDir={axis} />
                    <SortPlaceholder
                      accepts={boardAccepts}
                      className={c('lane-placeholder')}
                      index={boardData.children.length}
                    />
                  </Sortable>
                </div>
              </ScrollContainer>
            )}
          </div>
        </SearchContext.Provider>
      </KanbanContext.Provider>
    </DndScope>
  );
};
