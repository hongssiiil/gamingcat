import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, choose } from './model.js';
import { explorationRoute, explorationScale } from './exploration.js';
import { reefGeometry, reefMarkers } from './reef.js';
import { chartClearance, chartIslands, CELL, CHART_TOP, CHART_BOTTOM } from './sea-chart.js';

test('sea-chart islands stay clear of the route, detours and reef pins, leaving open sea between them',()=>{
    for(const width of [480,800])for(const lane of [0,1,2]){
        const s=freshState();s.voyageCriterion='safety';s.stage='fork';
        for(let i=0;i<5;i++){s.fork.lane=lane;s.fork.progress=1;choose(s);}
        const route=explorationRoute(s.completedPaths),sx=explorationScale(width);
        const lines=[{points:route.points.map(p=>[p.x,p.y]),pad:26}],rects=[];
        for(const nodeId of [1,3]){
            const g=reefGeometry(s,{nodeId});
            for(const key of ['north','channel','survey'])lines.push({points:g[key],pad:20});
            for(const m of reefMarkers(g))rects.push([m.x-40,m.x+40,m.y-30,m.y+50]);
        }
        const chartWidth=Math.ceil((route.nodes.at(-1).x+500)*sx);
        const clearance=chartClearance({rects,lines},{sx,sy:.5,ty:135,width:chartWidth});
        const islands=chartIslands(clearance,chartWidth);
        assert.ok(islands.length>=3,'some islands are drawn');
        const landColumns=new Set();
        for(const island of islands)for(const {c,top,bottom} of island.cols){
            landColumns.add(c);
            assert.ok(top>=CHART_TOP&&bottom<=CHART_BOTTOM,'island stays inside the parchment');
            assert.ok(bottom<=clearance.top[c]-10||top>=clearance.bottom[c]+10,`column ${c}: island reaches the route`);
        }
        // Islands, not a continent: most of the chart's width is open water.
        assert.ok(landColumns.size<Math.ceil(chartWidth/CELL)*.6);
    }
});
