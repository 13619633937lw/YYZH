
import { describe, it, expect } from 'vitest';
import { CoordinateService } from './coordinateService';
import { SwarmFormation } from '../types';

describe('CoordinateService', () => {
  it('should correctly convert percentage to local meters', () => {
    // Center (50, 50) should be (0, 0)
    const center = CoordinateService.pctToLocal(50, 50);
    expect(center.x).toBe(0);
    expect(center.y).toBe(0);

    // Top-Right (100, 0) should be (+500, +500)
    // Remember: Screen Y 0 is Top, so local Y should be positive (North)
    const topRight = CoordinateService.pctToLocal(100, 0);
    expect(topRight.x).toBe(500);
    expect(topRight.y).toBe(500);
  });

  it('should calculate distance correctly', () => {
    // Distance between (50,50) and (60,50)
    // 10% width = 100 meters
    const dist = CoordinateService.calculateDistanceMeters(50, 50, 60, 50);
    expect(dist).toBeCloseTo(100);
  });

  it('should calculate swarm offsets for V-Shape', () => {
    // Leader (idx 0)
    const leader = CoordinateService.getSwarmOffset(0, SwarmFormation.V_SHAPE, 10);
    expect(leader).toEqual({ x: 0, y: 0 });

    // Left Follower (idx 1) -> x: -10, y: -10
    const follower1 = CoordinateService.getSwarmOffset(1, SwarmFormation.V_SHAPE, 10);
    expect(follower1).toEqual({ x: -10, y: -10 });

    // Right Follower (idx 2) -> x: 10, y: -10
    const follower2 = CoordinateService.getSwarmOffset(2, SwarmFormation.V_SHAPE, 10);
    expect(follower2).toEqual({ x: 10, y: -10 });
  });
});
