'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useWorkbenchStore } from '@/store/workbenchStore';
import { fetchAllRootNodes, createRootNode, deleteRootNode } from '@/features/nodes/nodesApi';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const LAST_ROOT_KEY = 'mindmap:last_root_id';

export function MapListDropdown() {
  const queryClient = useQueryClient();
  const activeRootId = useWorkbenchStore((s) => s.activeRootId);
  const setActiveRootId = useWorkbenchStore((s) => s.setActiveRootId);

  const [isOpen, setIsOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data: allMaps = [] } = useQuery({
    queryKey: ['all-root-nodes'],
    queryFn: fetchAllRootNodes,
    staleTime: 30_000,
  });

  const currentMap = allMaps.find((m) => m.id === activeRootId);
  const currentTitle = currentMap?.content || '选择导图';

  const recentMaps = allMaps.slice(0, 5);

  const handleSwitchMap = (id: string) => {
    setActiveRootId(id);
    window.localStorage.setItem(LAST_ROOT_KEY, id);
    setIsOpen(false);
    queryClient.invalidateQueries({ queryKey: ['graph', id] });
  };

  const handleCreateNew = async () => {
    try {
      const newRoot = await createRootNode('新建导图');
      queryClient.invalidateQueries({ queryKey: ['all-root-nodes'] });
      handleSwitchMap(newRoot.id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      // 如果删除的是当前导图且有其他导图，切换到第一个不同的导图
      if (id === activeRootId && allMaps.length > 1) {
        const nextMap = allMaps.find((m) => m.id !== id);
        if (nextMap) {
          setActiveRootId(nextMap.id);
          window.localStorage.setItem(LAST_ROOT_KEY, nextMap.id);
        }
      }

      await deleteRootNode(id);
      queryClient.invalidateQueries({ queryKey: ['all-root-nodes'] });
      setDeleteConfirmId(null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            className="w-[240px] justify-between"
          >
            <span className="truncate">{currentTitle}</span>
            <svg
              className="ml-2 h-4 w-4 shrink-0 opacity-50"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 9l4-4 4 4m0 6l-4 4-4-4"
              />
            </svg>
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-[320px] p-0" align="end">
          <Command>
            <CommandInput placeholder="搜索导图..." />
            <CommandList>
              <CommandEmpty>未找到导图</CommandEmpty>

              {recentMaps.length > 0 && (
                <CommandGroup heading="📌 最近打开">
                  {recentMaps.map((map) => (
                    <CommandItem
                      key={map.id}
                      value={map.content}
                      onSelect={() => handleSwitchMap(map.id)}
                      className="flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        {map.id === activeRootId && (
                          <span className="text-green-600">✓</span>
                        )}
                        {map.content}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirmId(map.id);
                        }}
                      >
                        🗑️
                      </Button>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              <CommandSeparator />

              <CommandGroup heading={`📋 所有导图 (${allMaps.length})`}>
                {allMaps.slice(5).map((map) => (
                  <CommandItem
                    key={map.id}
                    value={map.content}
                    onSelect={() => handleSwitchMap(map.id)}
                    className="flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      {map.id === activeRootId && (
                        <span className="text-green-600">✓</span>
                      )}
                      {map.content}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmId(map.id);
                      }}
                    >
                      🗑️
                    </Button>
                  </CommandItem>
                ))}
              </CommandGroup>

              <CommandSeparator />

              <CommandGroup>
                <CommandItem onSelect={handleCreateNew}>
                  <span className="mr-2">➕</span>
                  创建新导图
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <AlertDialog
        open={!!deleteConfirmId}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除导图？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作不可恢复。导图中的所有节点和数据将被永久删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteConfirmId) {
                  handleDelete(deleteConfirmId);
                }
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
