// Adapted for the MC3 gallery. See SOURCES.md for changes.
// Copyright (c) 2018 Uber Technologies, Inc.
// SPDX-License-Identifier: Apache-2.0

import React, { useMemo, useEffect } from 'react';
import { cacheAs, Digraph, LayoutManager } from '@jaegertracing/plexus';
import cx from 'classnames';
import renderNode, { getNodeEmphasisRenderer } from './renderNode';
import { getUiFindVertexKeys, getEdgesAndVertices } from './traceDiffGraphUtils';
import './TraceDiffGraph.css';

const { classNameIsSmall, scaleOpacity, scaleStrokeOpacity } = Digraph.propsFactories;

export const UnconnectedTraceDiffGraph: React.FC<any> = React.memo(props => {
  const { a, b, uiFind = '', onPick } = props;

  const layoutManager = useMemo(() => new LayoutManager({ useDotEdges: true, splines: 'polyline', ranksep: 0.5, nodesep: 1.2 }), []);
  const cacheAsFn = useMemo(() => cacheAs.makeScope(), []);

  useEffect(() => {
    // componentWillUnmount lifecycle equivalent
    return () => {
      layoutManager.stopAndRelease();
    };
  }, [layoutManager]);

  const aData = a.data;
  const bData = b.data;

  if (!aData || !bData) {
    return <div className="TraceDiffGraph--graphWrapper" />;
  }

  const { edges, vertices } = getEdgesAndVertices(aData, bData);
  const keys = getUiFindVertexKeys(uiFind, vertices);
  const dagClassName = cx('TraceDiffGraph--dag', { 'is-uiFind-mode': !!uiFind });
  return (
    <div className="TraceDiffGraph--graphWrapper">
      <Digraph
        // `key` is necessary to see updates to the graph when a or b changes
        // TODO(joe): debug this issue in Digraph
        key={`${a.id} vs ${b.id}`}
        minimap
        zoom
        className={dagClassName}
        minimapClassName="u-miniMap"
        layoutManager={layoutManager}
        measurableNodesKey="nodes"
        layers={[
          {
            key: 'emphasis-nodes',
            layerType: 'svg',
            renderNode: getNodeEmphasisRenderer(keys),
          },
          {
            key: 'edges',
            layerType: 'svg',
            edges: true,
            defs: [{ localId: 'arrow' }],
            markerEndId: 'arrow',
            setOnContainer: cacheAsFn('edges/container', [
              scaleOpacity,
              scaleStrokeOpacity,
              { stroke: '#91acc5' },
            ]),
          },
          {
            renderNode: vertex => <div onClick={() => onPick(vertex.data)}>{renderNode(vertex)}</div>,
            key: 'nodes',
            measurable: true,
            layerType: 'html',
          },
        ]}
        setOnGraph={[classNameIsSmall, { style: { position: 'static' } }]}
        edges={edges}
        vertices={vertices}
      />

    </div>
  );
});

