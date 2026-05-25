import { Router, Request, Response } from 'express';
import { TerrainSnapshot } from '../../src/types';
import { 
  saveChunkedSnapshot, 
  loadChunkedSnapshot, 
  getStorageStats,
  cleanupOldSnapshots,
  validateTerrainData
} from '../services/chunkStorage';
import { STORAGE_CONFIG } from '../config';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 20, 100);
    const offset = (page - 1) * pageSize;
    
    const countResult = await import('../database').then(m => m.database.get<{ count: number }>(
      'SELECT COUNT(*) as count FROM terrain_snapshots'
    ));
    const total = countResult?.count || 0;
    
    const rows = await import('../database').then(m => m.database.all<{
      id: number;
      name: string;
      params_json: string;
      simulation_time: number;
      created_at: string;
      chunk_count: number;
      is_compressed: number;
    }>(
      `SELECT id, name, params_json, simulation_time, created_at, chunk_count, is_compressed
       FROM terrain_snapshots 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [pageSize, offset]
    ));
    
    const snapshots = rows.map(row => ({
      id: row.id,
      name: row.name,
      params: JSON.parse(row.params_json),
      simulationTime: row.simulation_time,
      createdAt: row.created_at,
      chunkCount: row.chunk_count,
      isCompressed: row.is_compressed === 1
    }));
    
    res.json({
      success: true,
      data: snapshots,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    });
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch snapshots' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const snapshot = await loadChunkedSnapshot(Number(id));
    
    res.json({
      success: true,
      data: {
        id: snapshot.id,
        name: snapshot.name,
        params: snapshot.params,
        terrainData: snapshot.terrainData,
        simulationTime: snapshot.simulationTime,
        createdAt: snapshot.createdAt,
        chunkCount: snapshot.chunkCount,
        isCompressed: snapshot.isCompressed
      }
    });
  } catch (error) {
    console.error('Error fetching snapshot:', error);
    if ((error as Error).message === 'Snapshot not found') {
      res.status(404).json({ success: false, error: 'Snapshot not found' });
    } else {
      res.status(500).json({ success: false, error: 'Failed to fetch snapshot' });
    }
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, params, terrainData, simulationTime } = req.body as TerrainSnapshot;
    
    if (!name || !params || !terrainData) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }
    
    if (!validateTerrainData(terrainData)) {
      return res.status(400).json({ success: false, error: 'Invalid terrain data format or values' });
    }
    
    const result = await saveChunkedSnapshot(
      name,
      params,
      terrainData,
      simulationTime || 0
    );
    
    console.log(`Snapshot saved: id=${result.snapshotId}, chunks=${result.chunkCount}, compression=${result.compressionRatio.toFixed(2)}%`);
    
    res.json({
      success: true,
      data: {
        id: result.snapshotId,
        name,
        params,
        simulationTime,
        chunkCount: result.chunkCount,
        isCompressed: STORAGE_CONFIG.COMPRESSION_ENABLED,
        compression: {
          originalSize: result.totalOriginalSize,
          compressedSize: result.totalCompressedSize,
          ratio: result.compressionRatio.toFixed(2) + '%'
        },
        dataHash: result.dataHash
      }
    });
  } catch (error) {
    console.error('Error saving snapshot:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to save snapshot: ' + (error as Error).message 
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const { database } = await import('../database');
    await database.run('DELETE FROM terrain_snapshots WHERE id = ?', [Number(id)]);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting snapshot:', error);
    res.status(500).json({ success: false, error: 'Failed to delete snapshot' });
  }
});

router.get('/stats/summary', async (_req: Request, res: Response) => {
  try {
    const stats = await getStorageStats();
    
    res.json({
      success: true,
      data: {
        totalSnapshots: stats.totalSnapshots,
        totalChunks: stats.totalChunks,
        totalSizeBytes: stats.totalSizeBytes,
        totalSizeMB: (stats.totalSizeBytes / 1024 / 1024).toFixed(2),
        avgChunkSizeBytes: stats.avgChunkSizeBytes,
        avgChunkSizeKB: (stats.avgChunkSizeBytes / 1024).toFixed(2),
        compressedSnapshots: stats.compressedSnapshots,
        avgCompressionRatio: stats.avgCompressionRatio.toFixed(2) + '%',
        storageConfig: {
          chunkSize: STORAGE_CONFIG.CHUNK_SIZE,
          compressionEnabled: STORAGE_CONFIG.COMPRESSION_ENABLED,
          compressionLevel: STORAGE_CONFIG.COMPRESSION_LEVEL,
          precisionDecimals: STORAGE_CONFIG.PRECISION_DECIMALS
        }
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch stats' });
  }
});

router.post('/admin/cleanup', async (req: Request, res: Response) => {
  try {
    const { maxAgeDays = 30 } = req.body;
    const deletedCount = await cleanupOldSnapshots(maxAgeDays);
    
    res.json({
      success: true,
      data: {
        deletedCount,
        maxAgeDays
      }
    });
  } catch (error) {
    console.error('Error cleaning up snapshots:', error);
    res.status(500).json({ success: false, error: 'Failed to cleanup snapshots' });
  }
});

export default router;
